import { Muxer, StreamTarget } from 'mp4-muxer';
import { OfflineAudioAnalyzer } from '../audio/AudioEngine';
import { SCENE_HEIGHT, SCENE_WIDTH } from '../constants/layout';
import { VideoRenderer } from '../rendering/VideoRenderer';
import type { ExportProgress, ExportSettings, TrackMetadata, VisualConfig } from '../types/station';

export interface ExportVideoParams {
  audioBuffer: AudioBuffer;
  metadata: TrackMetadata;
  config: VisualConfig;
  settings: ExportSettings;
  artworkSourceUrl: string | null;
  backgroundImageUrl: string | null;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

export interface ExportVideoResult {
  blob: Blob;
  fileName: string;
  byteSize: number;
  durationSeconds: number;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  backend: 'webcodecs' | 'ffmpeg';
}

class ChunkedMp4Buffer {
  private readonly chunks: { offset: number; data: Uint8Array }[] = [];
  private totalSize = 0;

  public write(data: Uint8Array, position: number): void {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);

    if (position === this.totalSize) {
      this.chunks.push({ offset: position, data: copy });
      this.totalSize += copy.byteLength;
      return;
    }

    if (position > this.totalSize) {
      const gap = position - this.totalSize;
      this.chunks.push({ offset: this.totalSize, data: new Uint8Array(gap) });
      this.chunks.push({ offset: position, data: copy });
      this.totalSize = position + copy.byteLength;
      return;
    }

    let writeStart = position;
    const writeEnd = position + copy.byteLength;

    for (const chunk of this.chunks) {
      const chunkStart = chunk.offset;
      const chunkEnd = chunk.offset + chunk.data.byteLength;
      if (writeEnd <= chunkStart || writeStart >= chunkEnd) continue;

      const overlapStart = Math.max(writeStart, chunkStart);
      const overlapEnd = Math.min(writeEnd, chunkEnd);
      const len = overlapEnd - overlapStart;
      chunk.data.set(
        copy.subarray(overlapStart - position, overlapStart - position + len),
        overlapStart - chunkStart
      );
      writeStart = overlapEnd;
    }

    if (writeEnd > this.totalSize) {
      const tailOffset = this.totalSize - position;
      const tail = copy.subarray(tailOffset);
      this.chunks.push({ offset: this.totalSize, data: new Uint8Array(tail) });
      this.totalSize = writeEnd;
    }
  }

  public toBlob(): Blob {
    const parts: ArrayBuffer[] = this.chunks.map((c) => {
      const buf = new ArrayBuffer(c.data.byteLength);
      new Uint8Array(buf).set(c.data);
      return buf;
    });
    return new Blob(parts, { type: 'video/mp4' });
  }
}

export interface Mp4ValidationResult {
  valid: boolean;
  hasFtyp: boolean;
  hasMoov: boolean;
  hasMdat: boolean;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  error?: string;
}

function readU32BE(view: DataView, offset: number): number {
  return view.getUint32(offset, false);
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function containsAsciiBytes(haystack: Uint8Array, needle: string): boolean {
  const n0 = needle.charCodeAt(0);
  const n1 = needle.charCodeAt(1);
  const n2 = needle.charCodeAt(2);
  const n3 = needle.charCodeAt(3);
  for (let i = 0; i <= haystack.length - 4; i++) {
    if (
      haystack[i] === n0 &&
      haystack[i + 1] === n1 &&
      haystack[i + 2] === n2 &&
      haystack[i + 3] === n3
    ) {
      return true;
    }
  }
  return false;
}

export async function validateMp4Blob(blob: Blob): Promise<Mp4ValidationResult> {
  if (!blob || blob.size < 32) {
    return {
      valid: false,
      hasFtyp: false,
      hasMoov: false,
      hasMdat: false,
      hasVideoTrack: false,
      hasAudioTrack: false,
      error: 'Generated MP4 output is empty or truncated.',
    };
  }

  let offset = 0;
  let hasFtyp = false;
  let hasMoov = false;
  let hasMdat = false;
  let mdatSize = 0;
  let hasVideoTrack = false;
  let hasAudioTrack = false;

  while (offset + 8 <= blob.size) {
    const headerBuf = await blob.slice(offset, offset + 16).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuf);
    const view = new DataView(headerBuf);

    let boxSize = readU32BE(view, 0);
    const boxType = readFourCC(headerBytes, 4);
    let headerLen = 8;

    if (boxSize === 1 && headerBytes.byteLength >= 16) {
      const high = readU32BE(view, 8);
      const low = readU32BE(view, 12);
      boxSize = high * 4294967296 + low;
      headerLen = 16;
    } else if (boxSize === 0) {
      boxSize = blob.size - offset;
    }

    if (boxSize < headerLen || offset + boxSize > blob.size) {
      break;
    }

    if (boxType === 'ftyp') hasFtyp = true;
    if (boxType === 'mdat') {
      hasMdat = true;
      mdatSize += boxSize - headerLen;
    }
    if (boxType === 'moov') {
      hasMoov = true;
      const moovBytes = new Uint8Array(await blob.slice(offset, offset + boxSize).arrayBuffer());
      hasVideoTrack = containsAsciiBytes(moovBytes, 'vide');
      hasAudioTrack = containsAsciiBytes(moovBytes, 'soun');
    }

    offset += boxSize;
  }

  const valid = hasFtyp && hasMoov && hasMdat && mdatSize > 0 && hasVideoTrack && hasAudioTrack;
  let error: string | undefined;
  if (!hasFtyp) error = 'Missing ftyp MP4 header box.';
  else if (!hasMoov) error = 'Missing moov MP4 container index.';
  else if (!hasMdat || mdatSize <= 0) error = 'Missing media data payload (mdat).';
  else if (!hasVideoTrack) error = 'MP4 does not contain a valid H.264 video track.';
  else if (!hasAudioTrack) error = 'MP4 does not contain a valid AAC audio track.';

  return {
    valid,
    hasFtyp,
    hasMoov,
    hasMdat,
    hasVideoTrack,
    hasAudioTrack,
    error,
  };
}

function nextYield(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Render cancelled by user.', 'AbortError');
  }
}

async function selectSupportedVideoConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const candidates = [
    'avc1.42002a', // Constrained/Baseline L4.2 (fastest software/hardware encode, universal playback)
    'avc1.4d002a', // Main Profile L4.2 (supports 1080p60)
    'avc1.64002a', // High Profile L4.2
    'avc1.42E028', // Constrained Baseline L4.0
    'avc1.4d0028', // Main L4.0
  ];

  const attemptPlans: {
    hardwareAcceleration?: HardwareAcceleration;
    latencyMode?: LatencyMode;
  }[] = [
    { hardwareAcceleration: 'prefer-hardware', latencyMode: 'realtime' },
    { hardwareAcceleration: 'no-preference', latencyMode: 'realtime' },
    { hardwareAcceleration: 'no-preference' },
  ];

  for (const plan of attemptPlans) {
    for (const codec of candidates) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        avc: { format: 'avc' },
        ...plan,
      };
      try {
        const support = await VideoEncoder.isConfigSupported(cfg);
        if (support.supported && support.config) {
          return support.config;
        }
      } catch {
        // Try next profile/plan
      }
    }
  }
  return null;
}

async function selectSupportedAudioConfig(
  preferredRate: number,
  preferredChannels: number
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined') return null;

  const sampleRates = Array.from(new Set([preferredRate, 48000, 44100]));
  const channelCounts = preferredChannels === 1 ? [1, 2] : [2, 1];

  for (const sampleRate of sampleRates) {
    for (const numberOfChannels of channelCounts) {
      const cfg: AudioEncoderConfig = {
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels,
        bitrate: 192_000,
      };
      try {
        const support = await AudioEncoder.isConfigSupported(cfg);
        if (support.supported && support.config) {
          return support.config;
        }
      } catch {
        // Try next rate/channel config
      }
    }
  }
  return null;
}

async function resampleAudioBuffer(
  source: AudioBuffer,
  targetRate: number,
  targetChannels: number
): Promise<AudioBuffer> {
  if (source.sampleRate === targetRate && source.numberOfChannels === targetChannels) {
    return source;
  }
  const length = Math.max(1, Math.ceil(source.duration * targetRate));
  const offline = new OfflineAudioContext(targetChannels, length, targetRate);
  const srcNode = offline.createBufferSource();
  srcNode.buffer = source;
  srcNode.connect(offline.destination);
  srcNode.start(0);
  return await offline.startRendering();
}

function encodeAudioBufferToWavBytes(buffer: AudioBuffer): Uint8Array {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const numSamples = buffer.length;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const wav = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wav);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1)) : null;

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s0 = Math.max(-1, Math.min(1, ch0[i]));
    view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
    offset += 2;
    if (ch1) {
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(wav);
}

async function loadImageBitmapForExport(url: string | null): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    return await createImageBitmap(blob);
  } catch {
    return null;
  }
}

export function sanitizeOutputFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[<>:"/\\|?*]+/g, '_');
  const base = cleaned || 'life-ah-visualizer-video';
  return base.toLowerCase().endsWith('.mp4') ? base : `${base}.mp4`;
}

interface DrainableEncoder {
  readonly encodeQueueSize: number;
  addEventListener: (type: 'dequeue', listener: () => void, options?: { once?: boolean }) => void;
  removeEventListener: (type: 'dequeue', listener: () => void) => void;
}

async function waitForEncoderDrain(
  encoder: DrainableEncoder,
  maxQueue: number,
  signal: AbortSignal
): Promise<void> {
  while (encoder.encodeQueueSize > maxQueue) {
    throwIfAborted(signal);
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        encoder.removeEventListener('dequeue', done);
        resolve();
      };
      encoder.addEventListener('dequeue', done, { once: true });
      const safetyTimer = setTimeout(done, 16);
      if (encoder.encodeQueueSize <= maxQueue) {
        done();
      }
    });
  }
}

export async function exportVideoToMp4(params: ExportVideoParams): Promise<ExportVideoResult> {
  const {
    audioBuffer,
    metadata,
    config,
    settings,
    artworkSourceUrl,
    backgroundImageUrl,
    signal,
    onProgress,
  } = params;
  const startWall = performance.now();
  const fps = settings.fps;
  const outWidth = settings.resolution === '720p' ? 1280 : SCENE_WIDTH;
  const outHeight = settings.resolution === '720p' ? 720 : SCENE_HEIGHT;
  const duration = audioBuffer.duration;
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const targetFileName = sanitizeOutputFilename(settings.filename);

  onProgress({
    phase: 'preparing',
    percent: 1,
    currentFrame: 0,
    totalFrames,
    elapsedSeconds: 0,
    etaSeconds: null,
    statusMessage: `Checking codecs & preparing ${settings.resolution} ${fps} FPS renderer...`,
    encoderBackend: null,
  });

  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }
  throwIfAborted(signal);

  const renderer = new VideoRenderer();
  const artworkBitmap = await loadImageBitmapForExport(artworkSourceUrl);
  if (artworkBitmap) {
    renderer.setArtworkImage(artworkBitmap, artworkSourceUrl);
  }
  const backgroundBitmap = await loadImageBitmapForExport(backgroundImageUrl);
  if (backgroundBitmap) {
    renderer.setBackgroundImage(backgroundBitmap, backgroundImageUrl);
  }

  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.width = SCENE_WIDTH;
  sceneCanvas.height = SCENE_HEIGHT;
  const sceneCtx = sceneCanvas.getContext('2d', { alpha: false });
  if (!sceneCtx) {
    throw new Error('Could not acquire 2D canvas context for video rendering.');
  }

  let encodeCanvas: HTMLCanvasElement = sceneCanvas;
  let encodeCtx: CanvasRenderingContext2D | null = null;
  if (outWidth !== SCENE_WIDTH || outHeight !== SCENE_HEIGHT) {
    encodeCanvas = document.createElement('canvas');
    encodeCanvas.width = outWidth;
    encodeCanvas.height = outHeight;
    encodeCtx = encodeCanvas.getContext('2d', { alpha: false });
    if (encodeCtx) {
      encodeCtx.imageSmoothingEnabled = true;
    }
  }

  const analyzer = new OfflineAudioAnalyzer();
  const baseMbps = settings.resolution === '720p' ? Math.min(5, settings.videoBitrateMbps) : settings.videoBitrateMbps;
  const effectiveMbps = fps === 60 ? Math.max(settings.resolution === '720p' ? 6 : 9, baseMbps) : baseMbps;
  const bitrateBps = Math.max(2_000_000, effectiveMbps * 1_000_000);

  const videoCfg = await selectSupportedVideoConfig(outWidth, outHeight, fps, bitrateBps);
  const audioCfg = await selectSupportedAudioConfig(
    audioBuffer.sampleRate,
    audioBuffer.numberOfChannels
  );

  let blob: Blob;
  let usedBackend: 'webcodecs' | 'ffmpeg';

  try {
    if (videoCfg && audioCfg) {
      usedBackend = 'webcodecs';
      blob = await encodeWithFullWebCodecs({
        audioBuffer,
        metadata,
        config,
        fps,
        outWidth,
        outHeight,
        totalFrames,
        sceneCanvas,
        sceneCtx,
        encodeCanvas,
        encodeCtx,
        renderer,
        analyzer,
        videoCfg,
        audioCfg,
        startWall,
        signal,
        onProgress,
      });
    } else if (videoCfg) {
      usedBackend = 'ffmpeg';
      blob = await encodeWebCodecsVideoPlusFfmpegAudio({
        audioBuffer,
        metadata,
        config,
        fps,
        outWidth,
        outHeight,
        totalFrames,
        sceneCanvas,
        sceneCtx,
        encodeCanvas,
        encodeCtx,
        renderer,
        analyzer,
        videoCfg,
        startWall,
        signal,
        onProgress,
      });
    } else {
      usedBackend = 'ffmpeg';
      blob = await encodeFullFfmpeg({
        audioBuffer,
        metadata,
        config,
        fps,
        outWidth,
        outHeight,
        totalFrames,
        sceneCanvas,
        sceneCtx,
        encodeCanvas,
        encodeCtx,
        renderer,
        analyzer,
        startWall,
        signal,
        onProgress,
      });
    }

    throwIfAborted(signal);

    onProgress({
      phase: 'validating',
      percent: 98,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSeconds: (performance.now() - startWall) / 1000,
      etaSeconds: 0,
      statusMessage: 'Validating MP4 container & A/V streams...',
      encoderBackend: usedBackend,
    });

    const validation = await validateMp4Blob(blob);
    if (!validation.valid) {
      throw new Error(validation.error || 'MP4 validation failed after encoding.');
    }

    onProgress({
      phase: 'done',
      percent: 100,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSeconds: (performance.now() - startWall) / 1000,
      etaSeconds: 0,
      statusMessage: 'MP4 video export complete and verified.',
      encoderBackend: usedBackend,
    });

    return {
      blob,
      fileName: targetFileName,
      byteSize: blob.size,
      durationSeconds: duration,
      hasVideoTrack: validation.hasVideoTrack,
      hasAudioTrack: validation.hasAudioTrack,
      backend: usedBackend,
    };
  } finally {
    if (artworkBitmap && 'close' in artworkBitmap) {
      artworkBitmap.close();
    }
    if (backgroundBitmap && 'close' in backgroundBitmap) {
      backgroundBitmap.close();
    }
  }
}

interface SharedEncodeContext {
  audioBuffer: AudioBuffer;
  metadata: TrackMetadata;
  config: VisualConfig;
  fps: number;
  outWidth: number;
  outHeight: number;
  totalFrames: number;
  sceneCanvas: HTMLCanvasElement;
  sceneCtx: CanvasRenderingContext2D;
  encodeCanvas: HTMLCanvasElement;
  encodeCtx: CanvasRenderingContext2D | null;
  renderer: VideoRenderer;
  analyzer: OfflineAudioAnalyzer;
  startWall: number;
  signal: AbortSignal;
  onProgress: (p: ExportProgress) => void;
}

function renderExportFrame(ctxObj: SharedEncodeContext, t: number): void {
  const analysis = ctxObj.analyzer.analyzeAtTime(ctxObj.audioBuffer, t);
  ctxObj.renderer.renderFrame(ctxObj.sceneCtx, {
    config: ctxObj.config,
    metadata: ctxObj.metadata,
    status: 'playing',
    currentTime: t,
    duration: ctxObj.audioBuffer.duration,
    volume: 1,
    muted: false,
    analysis,
    animTime: t,
    hasAudio: true,
  });

  if (ctxObj.encodeCtx && ctxObj.encodeCanvas !== ctxObj.sceneCanvas) {
    ctxObj.encodeCtx.drawImage(ctxObj.sceneCanvas, 0, 0, ctxObj.outWidth, ctxObj.outHeight);
  }
}

async function encodeWithFullWebCodecs(
  p: SharedEncodeContext & {
    videoCfg: VideoEncoderConfig;
    audioCfg: AudioEncoderConfig;
  }
): Promise<Blob> {
  const {
    audioBuffer,
    fps,
    outWidth,
    outHeight,
    totalFrames,
    encodeCanvas,
    videoCfg,
    audioCfg,
    startWall,
    signal,
    onProgress,
  } = p;

  const targetRate = audioCfg.sampleRate;
  const targetChannels = audioCfg.numberOfChannels;
  const preparedAudio = await resampleAudioBuffer(audioBuffer, targetRate, targetChannels);
  throwIfAborted(signal);

  const outBuffer = new ChunkedMp4Buffer();
  const muxer = new Muxer({
    target: new StreamTarget({
      onData: (data, position) => outBuffer.write(data, position),
    }),
    video: {
      codec: 'avc',
      width: outWidth,
      height: outHeight,
      frameRate: fps,
    },
    audio: {
      codec: 'aac',
      numberOfChannels: targetChannels,
      sampleRate: targetRate,
    },
    fastStart: false,
    firstTimestampBehavior: 'offset',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoCfg);

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  audioEncoder.configure(audioCfg);

  try {
    const frameDurationUs = Math.round(1_000_000 / fps);
    let lastYieldAt = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const t = Math.min(audioBuffer.duration, i / fps);
      renderExportFrame(p, t);

      const timestampUs = Math.round((i * 1_000_000) / fps);
      const frame = new VideoFrame(encodeCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      try {
        await waitForEncoderDrain(videoEncoder, 16, signal);
        videoEncoder.encode(frame, { keyFrame: i % (fps * 4) === 0 });
      } finally {
        frame.close();
      }

      const now = performance.now();
      if (now - lastYieldAt >= 100 || i === totalFrames - 1) {
        lastYieldAt = now;
        const elapsed = (now - startWall) / 1000;
        const frac = (i + 1) / totalFrames;
        const eta = frac > 0.02 ? (elapsed / frac) * (1 - frac) : null;
        onProgress({
          phase: 'encoding',
          percent: 3 + frac * 79,
          currentFrame: i + 1,
          totalFrames,
          elapsedSeconds: elapsed,
          etaSeconds: eta,
          statusMessage: `Rendering ${p.outHeight}p ${fps} FPS frames (${i + 1} / ${totalFrames})...`,
          encoderBackend: 'webcodecs',
        });
        await nextYield();
      }
    }

    const chunkSamples = 16384;
    const totalSamples = preparedAudio.length;
    const channelArrays: Float32Array[] = [];
    for (let c = 0; c < targetChannels; c++) {
      channelArrays.push(
        preparedAudio.getChannelData(Math.min(c, preparedAudio.numberOfChannels - 1))
      );
    }

    let lastAudioYieldAt = performance.now();
    for (let offset = 0; offset < totalSamples; offset += chunkSamples) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const count = Math.min(chunkSamples, totalSamples - offset);
      const planar = new Float32Array(count * targetChannels);
      for (let c = 0; c < targetChannels; c++) {
        planar.set(channelArrays[c].subarray(offset, offset + count), c * count);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: targetRate,
        numberOfFrames: count,
        numberOfChannels: targetChannels,
        timestamp: Math.round((offset / targetRate) * 1_000_000),
        data: planar,
      });

      try {
        await waitForEncoderDrain(audioEncoder, 24, signal);
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      const now = performance.now();
      if (now - lastAudioYieldAt >= 100) {
        lastAudioYieldAt = now;
        const audioFrac = Math.min(1, (offset + count) / totalSamples);
        onProgress({
          phase: 'encoding',
          percent: 82 + audioFrac * 12,
          currentFrame: totalFrames,
          totalFrames,
          elapsedSeconds: (now - startWall) / 1000,
          etaSeconds: null,
          statusMessage: `Encoding AAC audio stream (${Math.round(audioFrac * 100)}%)...`,
          encoderBackend: 'webcodecs',
        });
        await nextYield();
      }
    }

    onProgress({
      phase: 'muxing',
      percent: 95,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSeconds: (performance.now() - startWall) / 1000,
      etaSeconds: 1,
      statusMessage: 'Flushing encoders & muxing MP4 container...',
      encoderBackend: 'webcodecs',
    });

    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
    if (encoderError) throw encoderError;

    muxer.finalize();
    return outBuffer.toBlob();
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
  }
}

async function createLoadedFfmpeg(signal: AbortSignal) {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ffmpeg = new FFmpeg();
  const baseUrl = `${window.location.origin}/ffmpeg`;
  const abortListener = () => {
    try {
      ffmpeg.terminate();
    } catch {
      // Ignore terminate failure
    }
  };
  signal.addEventListener('abort', abortListener, { once: true });
  await ffmpeg.load({
    coreURL: `${baseUrl}/ffmpeg-core.js`,
    wasmURL: `${baseUrl}/ffmpeg-core.wasm`,
  });
  return {
    ffmpeg,
    cleanup: () => {
      signal.removeEventListener('abort', abortListener);
      try {
        ffmpeg.terminate();
      } catch {
        // Ignore
      }
    },
  };
}

async function encodeWebCodecsVideoPlusFfmpegAudio(
  p: SharedEncodeContext & { videoCfg: VideoEncoderConfig }
): Promise<Blob> {
  const {
    audioBuffer,
    fps,
    outWidth,
    outHeight,
    totalFrames,
    encodeCanvas,
    videoCfg,
    startWall,
    signal,
    onProgress,
  } = p;

  const videoBuffer = new ChunkedMp4Buffer();
  const muxer = new Muxer({
    target: new StreamTarget({
      onData: (data, position) => videoBuffer.write(data, position),
    }),
    video: {
      codec: 'avc',
      width: outWidth,
      height: outHeight,
      frameRate: fps,
    },
    fastStart: false,
    firstTimestampBehavior: 'offset',
  });

  let encoderError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoCfg);

  try {
    const frameDurationUs = Math.round(1_000_000 / fps);
    let lastYieldAt = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const t = Math.min(audioBuffer.duration, i / fps);
      renderExportFrame(p, t);

      const frame = new VideoFrame(encodeCanvas, {
        timestamp: Math.round((i * 1_000_000) / fps),
        duration: frameDurationUs,
      });
      try {
        await waitForEncoderDrain(videoEncoder, 16, signal);
        videoEncoder.encode(frame, { keyFrame: i % (fps * 4) === 0 });
      } finally {
        frame.close();
      }

      const now = performance.now();
      if (now - lastYieldAt >= 100 || i === totalFrames - 1) {
        lastYieldAt = now;
        const elapsed = (now - startWall) / 1000;
        const frac = (i + 1) / totalFrames;
        onProgress({
          phase: 'encoding',
          percent: 3 + frac * 74,
          currentFrame: i + 1,
          totalFrames,
          elapsedSeconds: elapsed,
          etaSeconds: frac > 0.02 ? (elapsed / frac) * (1 - frac) : null,
          statusMessage: `Rendering ${outHeight}p ${fps} FPS frames (${i + 1} / ${totalFrames})...`,
          encoderBackend: 'ffmpeg',
        });
        await nextYield();
      }
    }

    await videoEncoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
  }

  throwIfAborted(signal);
  onProgress({
    phase: 'muxing',
    percent: 82,
    currentFrame: totalFrames,
    totalFrames,
    elapsedSeconds: (performance.now() - startWall) / 1000,
    etaSeconds: null,
    statusMessage: 'Encoding AAC audio & muxing MP4 via FFmpeg.wasm...',
    encoderBackend: 'ffmpeg',
  });

  const { ffmpeg, cleanup } = await createLoadedFfmpeg(signal);
  try {
    const videoMp4Bytes = new Uint8Array(await videoBuffer.toBlob().arrayBuffer());
    const wavBytes = encodeAudioBufferToWavBytes(audioBuffer);

    await ffmpeg.writeFile('video.mp4', videoMp4Bytes);
    await ffmpeg.writeFile('audio.wav', wavBytes);

    const exitCode = await ffmpeg.exec([
      '-i',
      'video.mp4',
      '-i',
      'audio.wav',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      'output.mp4',
    ]);

    if (exitCode !== 0) {
      throw new Error(`FFmpeg.wasm muxing failed with exit code ${exitCode}.`);
    }

    const outData = (await ffmpeg.readFile('output.mp4')) as Uint8Array;
    const copy = new ArrayBuffer(outData.byteLength);
    new Uint8Array(copy).set(outData);
    return new Blob([copy], { type: 'video/mp4' });
  } finally {
    cleanup();
  }
}

async function encodeFullFfmpeg(p: SharedEncodeContext): Promise<Blob> {
  const { audioBuffer, fps, totalFrames, encodeCanvas, startWall, signal, onProgress } = p;

  const { ffmpeg, cleanup } = await createLoadedFfmpeg(signal);

  try {
    const wavBytes = encodeAudioBufferToWavBytes(audioBuffer);
    await ffmpeg.writeFile('audio.wav', wavBytes);

    const segmentFrames = fps * 5;
    const segmentFiles: string[] = [];
    let lastYieldAt = performance.now();

    for (let segStart = 0; segStart < totalFrames; segStart += segmentFrames) {
      throwIfAborted(signal);
      const segEnd = Math.min(totalFrames, segStart + segmentFrames);
      const segCount = segEnd - segStart;

      for (let localIdx = 0; localIdx < segCount; localIdx++) {
        throwIfAborted(signal);
        const globalIdx = segStart + localIdx;
        const t = Math.min(audioBuffer.duration, globalIdx / fps);
        renderExportFrame(p, t);

        const jpgBlob = await new Promise<Blob>((resolve, reject) => {
          encodeCanvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Failed to capture canvas frame.'))),
            'image/jpeg',
            0.92
          );
        });
        const frameName = `f_${String(localIdx).padStart(5, '0')}.jpg`;
        await ffmpeg.writeFile(frameName, new Uint8Array(await jpgBlob.arrayBuffer()));

        const now = performance.now();
        if (now - lastYieldAt >= 100) {
          lastYieldAt = now;
          const elapsed = (now - startWall) / 1000;
          const frac = (globalIdx + 1) / totalFrames;
          onProgress({
            phase: 'encoding',
            percent: 3 + frac * 75,
            currentFrame: globalIdx + 1,
            totalFrames,
            elapsedSeconds: elapsed,
            etaSeconds: frac > 0.02 ? (elapsed / frac) * (1 - frac) : null,
            statusMessage: `Encoding frame ${globalIdx + 1} / ${totalFrames} (FFmpeg.wasm)...`,
            encoderBackend: 'ffmpeg',
          });
          await nextYield();
        }
      }

      const segName = `seg_${segmentFiles.length}.mp4`;
      const segCode = await ffmpeg.exec([
        '-framerate',
        String(fps),
        '-i',
        'f_%05d.jpg',
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        segName,
      ]);
      if (segCode !== 0) {
        throw new Error(`FFmpeg.wasm segment encoding failed with exit code ${segCode}.`);
      }

      for (let localIdx = 0; localIdx < segCount; localIdx++) {
        await ffmpeg.deleteFile(`f_${String(localIdx).padStart(5, '0')}.jpg`);
      }
      segmentFiles.push(segName);
    }

    throwIfAborted(signal);
    onProgress({
      phase: 'muxing',
      percent: 88,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSeconds: (performance.now() - startWall) / 1000,
      etaSeconds: null,
      statusMessage: 'Concatenating segments & muxing AAC audio...',
      encoderBackend: 'ffmpeg',
    });

    const concatTxt = segmentFiles.map((s) => `file '${s}'`).join('\n');
    await ffmpeg.writeFile('concat.txt', new TextEncoder().encode(concatTxt));

    const finalCode = await ffmpeg.exec([
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'concat.txt',
      '-i',
      'audio.wav',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      'output.mp4',
    ]);
    if (finalCode !== 0) {
      throw new Error(`FFmpeg.wasm final mux failed with exit code ${finalCode}.`);
    }

    const outData = (await ffmpeg.readFile('output.mp4')) as Uint8Array;
    const copy = new ArrayBuffer(outData.byteLength);
    new Uint8Array(copy).set(outData);
    return new Blob([copy], { type: 'video/mp4' });
  } finally {
    cleanup();
  }
}

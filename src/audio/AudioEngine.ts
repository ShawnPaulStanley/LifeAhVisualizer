import {
  detectAudioFormat,
  parseAudioMetadata,
  type ParsedAudioMetadata,
} from './MetadataParser';
import type { AudioAnalysisFrame, PlaybackStatus, TrackMetadata } from '../types/station';

export const FFT_SIZE = 2048;
export const SMOOTHING_TIME_CONSTANT = 0.78;
export const MIN_DECIBELS = -90;
export const MAX_DECIBELS = -12;

export class OfflineAudioAnalyzer {
  private readonly fftSize: number;
  private readonly halfSize: number;
  private readonly blackman: Float32Array;
  private readonly bitRev: Uint16Array;
  private readonly cosTable: Float32Array;
  private readonly sinTable: Float32Array;
  private readonly real: Float32Array;
  private readonly imag: Float32Array;
  private readonly smoothedMag: Float32Array;
  private readonly timeDomain: Uint8Array;
  private readonly frequency: Uint8Array;

  constructor(fftSize = FFT_SIZE) {
    this.fftSize = fftSize;
    this.halfSize = fftSize / 2;
    this.blackman = new Float32Array(fftSize);
    this.bitRev = new Uint16Array(fftSize);
    this.cosTable = new Float32Array(this.halfSize);
    this.sinTable = new Float32Array(this.halfSize);
    this.real = new Float32Array(fftSize);
    this.imag = new Float32Array(fftSize);
    this.smoothedMag = new Float32Array(this.halfSize);
    this.timeDomain = new Uint8Array(fftSize);
    this.frequency = new Uint8Array(this.halfSize);

    const alpha = 0.16;
    const a0 = (1 - alpha) / 2;
    const a1 = 0.5;
    const a2 = alpha / 2;
    const bits = Math.log2(fftSize);

    for (let i = 0; i < fftSize; i++) {
      this.blackman[i] =
        a0 -
        a1 * Math.cos((2 * Math.PI * i) / (fftSize - 1)) +
        a2 * Math.cos((4 * Math.PI * i) / (fftSize - 1));

      let rev = 0;
      for (let b = 0; b < bits; b++) {
        if ((i >> b) & 1) {
          rev |= 1 << (bits - 1 - b);
        }
      }
      this.bitRev[i] = rev;
    }

    for (let i = 0; i < this.halfSize; i++) {
      const angle = (-2 * Math.PI * i) / fftSize;
      this.cosTable[i] = Math.cos(angle);
      this.sinTable[i] = Math.sin(angle);
    }
  }

  public reset(): void {
    this.smoothedMag.fill(0);
    this.timeDomain.fill(128);
    this.frequency.fill(0);
  }

  public analyzeAtTime(buffer: AudioBuffer, timeSec: number): AudioAnalysisFrame {
    const sampleRate = buffer.sampleRate;
    const totalSamples = buffer.length;
    const channels = buffer.numberOfChannels;
    const endIdx = Math.floor(timeSec * sampleRate);
    const startIdx = endIdx - this.fftSize;

    const ch0 = buffer.getChannelData(0);
    const ch1 = channels > 1 ? buffer.getChannelData(1) : null;

    let sumSq = 0;
    let peak = 0;

    for (let i = 0; i < this.fftSize; i++) {
      const idx = startIdx + i;
      let sample = 0;
      if (idx >= 0 && idx < totalSamples) {
        sample = ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx];
      }

      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSq += sample * sample;

      const byteVal = Math.max(0, Math.min(255, Math.floor((sample + 1) * 128)));
      this.timeDomain[i] = byteVal;

      const revIdx = this.bitRev[i];
      this.real[revIdx] = sample * this.blackman[i];
      this.imag[revIdx] = 0;
    }

    for (let size = 2; size <= this.fftSize; size <<= 1) {
      const half = size >> 1;
      const step = this.fftSize / size;
      for (let i = 0; i < this.fftSize; i += size) {
        let tableIdx = 0;
        for (let j = i; j < i + half; j++) {
          const k = j + half;
          const cos = this.cosTable[tableIdx];
          const sin = this.sinTable[tableIdx];
          const tReal = this.real[k] * cos - this.imag[k] * sin;
          const tImag = this.real[k] * sin + this.imag[k] * cos;
          this.real[k] = this.real[j] - tReal;
          this.imag[k] = this.imag[j] - tImag;
          this.real[j] += tReal;
          this.imag[j] += tImag;
          tableIdx += step;
        }
      }
    }

    const dbRange = MAX_DECIBELS - MIN_DECIBELS;
    const normFactor = 1 / this.fftSize;

    for (let k = 0; k < this.halfSize; k++) {
      const re = this.real[k] * normFactor;
      const im = this.imag[k] * normFactor;
      const mag = Math.hypot(re, im);

      const smoothed =
        SMOOTHING_TIME_CONSTANT * this.smoothedMag[k] + (1 - SMOOTHING_TIME_CONSTANT) * mag;
      this.smoothedMag[k] = smoothed;

      const db = smoothed > 1e-9 ? 20 * Math.log10(smoothed) : MIN_DECIBELS;
      const scaled = ((db - MIN_DECIBELS) / dbRange) * 255;
      this.frequency[k] = Math.max(0, Math.min(255, Math.round(scaled)));
    }

    return {
      timeDomain: this.timeDomain,
      frequency: this.frequency,
      rms: Math.sqrt(sumSq / this.fftSize),
      peak,
    };
  }
}

export interface LoadedAudioResult {
  buffer: AudioBuffer;
  metadata: TrackMetadata;
  parsed: ParsedAudioMetadata;
  file: File;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;

  private audioBuffer: AudioBuffer | null = null;
  private sourceFile: File | null = null;
  private status: PlaybackStatus = 'stopped';
  private startTime = 0;
  private pauseOffset = 0;
  private volume = 0.85;
  private muted = false;
  private playbackGeneration = 0;

  private readonly timeDomainBuf = new Uint8Array(FFT_SIZE);
  private readonly frequencyBuf = new Uint8Array(FFT_SIZE / 2);
  private onEndedCallback: (() => void) | null = null;

  constructor() {
    this.timeDomainBuf.fill(128);
    this.frequencyBuf.fill(0);
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = SMOOTHING_TIME_CONSTANT;
      this.analyser.minDecibels = MIN_DECIBELS;
      this.analyser.maxDecibels = MAX_DECIBELS;

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.muted ? 0 : this.volume;

      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public setOnEnded(cb: (() => void) | null): void {
    this.onEndedCallback = cb;
  }

  public async loadFile(file: File): Promise<LoadedAudioResult> {
    if (file.size === 0) {
      throw new Error('The selected audio file is empty (0 bytes).');
    }

    const arrayBuffer = await file.arrayBuffer();
    const headerSlice = new Uint8Array(arrayBuffer, 0, Math.min(32, arrayBuffer.byteLength));
    const format = detectAudioFormat(headerSlice, file.name, file.type);

    if (!format) {
      throw new Error(
        `Unsupported file format "${file.name}". Please upload a valid MP3 or WAV audio file.`
      );
    }

    const parsed = parseAudioMetadata(arrayBuffer, file.name);
    const ctx = this.ensureContext();

    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(arrayBuffer);
    } catch {
      throw new Error(
        `Unable to decode "${file.name}". The file may be corrupted or use an unsupported codec.`
      );
    }

    if (!decoded || decoded.duration <= 0 || decoded.length === 0) {
      throw new Error(`Decoded audio "${file.name}" has zero duration.`);
    }

    this.stop();
    this.audioBuffer = decoded;
    this.sourceFile = file;
    this.pauseOffset = 0;

    let artworkUrl: string | null = null;
    if (parsed.artworkBlob) {
      artworkUrl = URL.createObjectURL(parsed.artworkBlob);
    }

    const metadata: TrackMetadata = {
      artist: parsed.artist,
      title: parsed.title,
      album: parsed.album,
      year: parsed.year || undefined,
      comment: parsed.comment || undefined,
      fileName: file.name,
      fileSize: file.size,
      format,
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
      duration: decoded.duration,
      artworkUrl,
      artworkMime: parsed.artworkMime || undefined,
      hasEmbeddedArtist: parsed.hasEmbeddedArtist,
      hasEmbeddedTitle: parsed.hasEmbeddedTitle,
      hasEmbeddedAlbum: parsed.hasEmbeddedAlbum,
    };

    return {
      buffer: decoded,
      metadata,
      parsed,
      file,
    };
  }

  public getBuffer(): AudioBuffer | null {
    return this.audioBuffer;
  }

  public getSourceFile(): File | null {
    return this.sourceFile;
  }

  public getDuration(): number {
    return this.audioBuffer ? this.audioBuffer.duration : 0;
  }

  public getStatus(): PlaybackStatus {
    return this.status;
  }

  public getCurrentTime(): number {
    if (!this.audioBuffer) return 0;
    if (this.status === 'playing' && this.ctx) {
      const elapsed = this.ctx.currentTime - this.startTime;
      return Math.min(this.audioBuffer.duration, Math.max(0, elapsed));
    }
    return Math.min(this.audioBuffer.duration, Math.max(0, this.pauseOffset));
  }

  public async play(): Promise<void> {
    if (!this.audioBuffer) return;
    if (this.status === 'playing') return;

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.pauseOffset >= this.audioBuffer.duration) {
      this.pauseOffset = 0;
    }

    this.startPlaybackFromOffset(this.pauseOffset);
  }

  private startPlaybackFromOffset(offset: number): void {
    if (!this.audioBuffer || !this.ctx || !this.analyser) return;

    this.cleanupSourceNode();

    const source = this.ctx.createBufferSource();
    source.buffer = this.audioBuffer;
    source.connect(this.analyser);

    const gen = ++this.playbackGeneration;
    source.onended = () => {
      if (gen !== this.playbackGeneration) return;
      if (this.status === 'playing') {
        this.status = 'stopped';
        this.pauseOffset = 0;
        this.resetSilenceBuffers();
        this.cleanupSourceNode();
        this.onEndedCallback?.();
      }
    };

    const clampedOffset = Math.max(0, Math.min(this.audioBuffer.duration - 0.001, offset));
    this.startTime = this.ctx.currentTime - clampedOffset;
    this.pauseOffset = clampedOffset;
    this.status = 'playing';
    this.sourceNode = source;
    source.start(0, clampedOffset);
  }

  public pause(): void {
    if (this.status !== 'playing') return;
    this.pauseOffset = this.getCurrentTime();
    this.playbackGeneration++;
    this.cleanupSourceNode();
    this.status = 'paused';
  }

  public stop(): void {
    this.playbackGeneration++;
    this.cleanupSourceNode();
    this.status = 'stopped';
    this.pauseOffset = 0;
    this.resetSilenceBuffers();
  }

  public seek(timeSec: number): void {
    if (!this.audioBuffer) return;
    const clamped = Math.max(0, Math.min(this.audioBuffer.duration, timeSec));
    const wasPlaying = this.status === 'playing';
    this.playbackGeneration++;
    this.cleanupSourceNode();
    this.pauseOffset = clamped;

    if (wasPlaying) {
      this.startPlaybackFromOffset(clamped);
    } else if (this.status === 'stopped' && clamped > 0) {
      this.status = 'paused';
    }
  }

  public skipBy(deltaSeconds: number): void {
    const next = this.getCurrentTime() + deltaSeconds;
    this.seek(next);
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unload(): void {
    this.stop();
    this.audioBuffer = null;
    this.sourceFile = null;
  }

  public getAnalysisFrame(): AudioAnalysisFrame {
    if (this.status === 'stopped' || !this.audioBuffer) {
      this.resetSilenceBuffers();
      return {
        timeDomain: this.timeDomainBuf,
        frequency: this.frequencyBuf,
        rms: 0,
        peak: 0,
      };
    }

    if (this.status === 'paused' || !this.analyser) {
      return this.computeStats(this.timeDomainBuf, this.frequencyBuf);
    }

    this.analyser.getByteTimeDomainData(this.timeDomainBuf);
    this.analyser.getByteFrequencyData(this.frequencyBuf);
    return this.computeStats(this.timeDomainBuf, this.frequencyBuf);
  }

  private computeStats(timeDomain: Uint8Array, frequency: Uint8Array): AudioAnalysisFrame {
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < timeDomain.length; i++) {
      const normalized = (timeDomain[i] - 128) / 128;
      const abs = Math.abs(normalized);
      if (abs > peak) peak = abs;
      sumSq += normalized * normalized;
    }
    return {
      timeDomain,
      frequency,
      rms: Math.sqrt(sumSq / timeDomain.length),
      peak,
    };
  }

  private resetSilenceBuffers(): void {
    this.timeDomainBuf.fill(128);
    this.frequencyBuf.fill(0);
  }

  private cleanupSourceNode(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
      } catch {
        // Ignore already-stopped node errors
      }
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.sourceNode = null;
    }
  }

  public dispose(): void {
    this.unload();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.gainNode = null;
  }
}

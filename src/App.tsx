import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio/AudioEngine';
import { CustomizationPanel } from './components/CustomizationPanel';
import { Dialogs } from './components/Dialogs';
import { ExportPanel } from './components/ExportPanel';
import { MainWindow } from './components/MainWindow';
import { applyThemePreset, createDefaultVisualConfig } from './constants/themes';
import { exportVideoToMp4 } from './export/MP4Encoder';
import { formatTimeWithHoursIfNeeded, VideoRenderer } from './rendering/VideoRenderer';
import type {
  ActiveDialog,
  ExportProgress,
  ExportSettings,
  PlaybackStatus,
  ThemePresetId,
  TrackMetadata,
  VisualConfig,
} from './types/station';

const INITIAL_EXPORT_PROGRESS: ExportProgress = {
  phase: 'idle',
  percent: 0,
  currentFrame: 0,
  totalFrames: 0,
  elapsedSeconds: 0,
  etaSeconds: null,
  statusMessage: '',
  encoderBackend: null,
};

const DEFAULT_METADATA: TrackMetadata = {
  artist: 'Shawn',
  title: 'Ep1Ballsacks',
  album: 'Life Ah? Pathukalam!',
  fileName: '',
  fileSize: 0,
  format: 'MP3/WAV',
  sampleRate: 44100,
  channels: 2,
  duration: 0,
  artworkUrl: null,
};

function deriveVideoBaseName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').trim();
  return base ? `${base}-life-ah-visualizer` : 'life-ah-visualizer-video';
}

export function App() {
  const audioEngineRef = useRef<AudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioEngine();
  }
  const rendererRef = useRef<VideoRenderer | null>(null);
  if (!rendererRef.current) {
    rendererRef.current = new VideoRenderer();
  }

  const audioInputRef = useRef<HTMLInputElement>(null);
  const artworkInputRef = useRef<HTMLInputElement>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const artworkUrlRef = useRef<string | null>(null);
  const backgroundUrlRef = useRef<string | null>(null);
  const exportedUrlRef = useRef<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [config, setConfig] = useState<VisualConfig>(() => createDefaultVisualConfig());
  const [metadata, setMetadata] = useState<TrackMetadata>(() => ({ ...DEFAULT_METADATA }));
  const [preserveCustomMetadata, setPreserveCustomMetadata] = useState(false);
  const [status, setStatus] = useState<PlaybackStatus>('stopped');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [artworkVersion, setArtworkVersion] = useState(0);
  const [backgroundVersion, setBackgroundVersion] = useState(0);
  const [backgroundPreviewUrl, setBackgroundPreviewUrl] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'customize' | 'export'>('customize');
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [trayClock, setTrayClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    resolution: '1080p',
    fps: 30,
    filename: 'life-ah-visualizer-video',
    videoBitrateMbps: 6,
  });
  const [exportProgress, setExportProgress] = useState<ExportProgress>(INITIAL_EXPORT_PROGRESS);
  const [exportedBlobUrl, setExportedBlobUrl] = useState<string | null>(null);
  const [exportedByteSize, setExportedByteSize] = useState(0);
  const [exportedFileName, setExportedFileName] = useState('life-ah-visualizer-video.mp4');

  const revokeArtworkUrl = useCallback(() => {
    if (artworkUrlRef.current) {
      URL.revokeObjectURL(artworkUrlRef.current);
      artworkUrlRef.current = null;
    }
  }, []);

  const revokeBackgroundUrl = useCallback(() => {
    if (backgroundUrlRef.current) {
      URL.revokeObjectURL(backgroundUrlRef.current);
      backgroundUrlRef.current = null;
    }
  }, []);

  const revokeExportUrl = useCallback(() => {
    if (exportedUrlRef.current) {
      URL.revokeObjectURL(exportedUrlRef.current);
      exportedUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const engine = audioEngineRef.current!;
    engine.setOnEnded(() => {
      setStatus('stopped');
      setCurrentTime(0);
      rendererRef.current?.resetVisualState();
    });

    const clockId = window.setInterval(() => {
      setTrayClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 15_000);

    return () => {
      window.clearInterval(clockId);
      exportAbortRef.current?.abort();
      engine.dispose();
      revokeArtworkUrl();
      revokeBackgroundUrl();
      revokeExportUrl();
    };
  }, [revokeArtworkUrl, revokeBackgroundUrl, revokeExportUrl]);

  const applyArtworkUrlToRenderer = useCallback((url: string | null) => {
    const renderer = rendererRef.current!;
    if (!url) {
      renderer.setArtworkImage(null, null);
      setArtworkVersion((v) => v + 1);
      return;
    }
    const img = new Image();
    img.onload = () => {
      renderer.setArtworkImage(img, url);
      setArtworkVersion((v) => v + 1);
    };
    img.onerror = () => {
      renderer.setArtworkImage(null, null);
      setArtworkVersion((v) => v + 1);
    };
    img.src = url;
  }, []);

  const applyBackgroundUrlToRenderer = useCallback((url: string | null) => {
    const renderer = rendererRef.current!;
    if (!url) {
      renderer.setBackgroundImage(null, null);
      setBackgroundPreviewUrl(null);
      setBackgroundVersion((v) => v + 1);
      return;
    }
    const img = new Image();
    img.onload = () => {
      renderer.setBackgroundImage(img, url);
      setBackgroundPreviewUrl(url);
      setBackgroundVersion((v) => v + 1);
    };
    img.onerror = () => {
      renderer.setBackgroundImage(null, null);
      setBackgroundPreviewUrl(null);
      setBackgroundVersion((v) => v + 1);
    };
    img.src = url;
  }, []);

  const handleLoadAudioFile = useCallback(
    async (file: File) => {
      setErrorBanner(null);
      try {
        const engine = audioEngineRef.current!;
        const loaded = await engine.loadFile(file);

        if (loaded.metadata.artworkUrl) {
          revokeArtworkUrl();
          artworkUrlRef.current = loaded.metadata.artworkUrl;
          applyArtworkUrlToRenderer(loaded.metadata.artworkUrl);
        }

        setMetadata((prev) => ({
          ...loaded.metadata,
          artist:
            !preserveCustomMetadata && loaded.metadata.hasEmbeddedArtist
              ? loaded.metadata.artist
              : prev.artist,
          title:
            !preserveCustomMetadata && loaded.metadata.hasEmbeddedTitle
              ? loaded.metadata.title
              : prev.title,
          album:
            !preserveCustomMetadata && loaded.metadata.hasEmbeddedAlbum
              ? loaded.metadata.album
              : prev.album,
          artworkUrl: loaded.metadata.artworkUrl || prev.artworkUrl,
          artworkMime: loaded.metadata.artworkUrl ? loaded.metadata.artworkMime : prev.artworkMime,
        }));
        setDuration(loaded.metadata.duration);
        setCurrentTime(0);
        setStatus('stopped');
        setHasAudio(true);
        setIsMinimized(false);
        rendererRef.current?.resetVisualState();

        setExportSettings((prev) => ({
          ...prev,
          filename: deriveVideoBaseName(file.name),
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load audio file.';
        setErrorBanner(message);
      }
    },
    [applyArtworkUrlToRenderer, preserveCustomMetadata, revokeArtworkUrl]
  );

  const handleUploadArtworkFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        setErrorBanner('Please select a valid PNG, JPG, GIF, or WebP image for album artwork.');
        return;
      }
      setErrorBanner(null);
      const url = URL.createObjectURL(file);
      revokeArtworkUrl();
      artworkUrlRef.current = url;
      applyArtworkUrlToRenderer(url);
      setMetadata((prev) => ({
        ...prev,
        artworkUrl: url,
        artworkMime: file.type,
      }));
    },
    [applyArtworkUrlToRenderer, revokeArtworkUrl]
  );

  const handleClearArtwork = useCallback(() => {
    revokeArtworkUrl();
    applyArtworkUrlToRenderer(null);
    setMetadata((prev) => ({ ...prev, artworkUrl: null, artworkMime: undefined }));
  }, [applyArtworkUrlToRenderer, revokeArtworkUrl]);

  const handleUploadBackgroundFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        setErrorBanner('Please select a valid PNG, JPG, GIF, or WebP image for background.');
        return;
      }
      setErrorBanner(null);
      const url = URL.createObjectURL(file);
      revokeBackgroundUrl();
      backgroundUrlRef.current = url;
      applyBackgroundUrlToRenderer(url);
    },
    [applyBackgroundUrlToRenderer, revokeBackgroundUrl]
  );

  const handleClearBackground = useCallback(() => {
    revokeBackgroundUrl();
    applyBackgroundUrlToRenderer(null);
  }, [applyBackgroundUrlToRenderer, revokeBackgroundUrl]);

  const handleEject = useCallback(() => {
    audioEngineRef.current?.unload();
    rendererRef.current?.resetVisualState();
    setMetadata((prev) => ({
      ...prev,
      fileName: '',
      fileSize: 0,
      format: 'MP3/WAV',
      duration: 0,
    }));
    setHasAudio(false);
    setStatus('stopped');
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const handlePlay = useCallback(async () => {
    if (!hasAudio) return;
    try {
      await audioEngineRef.current!.play();
      setStatus('playing');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to start audio playback.');
    }
  }, [hasAudio]);

  const handlePause = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.pause();
    setStatus(engine.getStatus());
    setCurrentTime(engine.getCurrentTime());
  }, []);

  const handleStop = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.stop();
    setStatus('stopped');
    setCurrentTime(0);
    rendererRef.current?.resetVisualState();
  }, []);

  const handleSeek = useCallback((timeSec: number) => {
    const engine = audioEngineRef.current!;
    engine.seek(timeSec);
    setCurrentTime(engine.getCurrentTime());
    setStatus(engine.getStatus());
  }, []);

  const handlePrevTrack = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.seek(0);
    setCurrentTime(engine.getCurrentTime());
    setStatus(engine.getStatus());
  }, []);

  const handleRewind = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.skipBy(-5);
    setCurrentTime(engine.getCurrentTime());
    setStatus(engine.getStatus());
  }, []);

  const handleFastForward = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.skipBy(5);
    setCurrentTime(engine.getCurrentTime());
    setStatus(engine.getStatus());
  }, []);

  const handleNextTrack = useCallback(() => {
    const engine = audioEngineRef.current!;
    engine.skipBy(15);
    setCurrentTime(engine.getCurrentTime());
    setStatus(engine.getStatus());
  }, []);

  const handleChangeVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    audioEngineRef.current!.setVolume(clamped);
    setVolume(clamped);
    if (clamped > 0 && audioEngineRef.current!.isMuted()) {
      audioEngineRef.current!.setMuted(false);
      setMuted(false);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    audioEngineRef.current!.setMuted(next);
    setMuted(next);
  }, [muted]);

  const handleUpdateConfig = useCallback((patch: Partial<VisualConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback((presetId: ThemePresetId) => {
    setConfig((prev) => applyThemePreset(prev, presetId));
  }, []);

  const handleUpdateMetadata = useCallback(
    (patch: Partial<Pick<TrackMetadata, 'artist' | 'title' | 'album'>>) => {
      setMetadata((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleStartExport = useCallback(async () => {
    const engine = audioEngineRef.current!;
    const buffer = engine.getBuffer();
    if (!buffer || !metadata) {
      setErrorBanner('Please load an MP3 or WAV audio file before rendering a video.');
      return;
    }

    setActiveTab('export');
    setErrorBanner(null);

    if (status === 'playing') {
      handlePause();
    }

    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    revokeExportUrl();
    setExportedBlobUrl(null);
    setExportedByteSize(0);

    try {
      const result = await exportVideoToMp4({
        audioBuffer: buffer,
        metadata,
        config,
        settings: exportSettings,
        artworkSourceUrl: artworkUrlRef.current,
        backgroundImageUrl: backgroundUrlRef.current,
        signal: controller.signal,
        onProgress: setExportProgress,
      });

      const url = URL.createObjectURL(result.blob);
      exportedUrlRef.current = url;
      setExportedBlobUrl(url);
      setExportedByteSize(result.byteSize);
      setExportedFileName(result.fileName);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportProgress({
          ...INITIAL_EXPORT_PROGRESS,
          phase: 'cancelled',
          statusMessage: 'Render cancelled.',
        });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during MP4 export.';
      setExportProgress((prev) => ({
        ...prev,
        phase: 'error',
        statusMessage: 'Export failed.',
        errorMessage: message,
      }));
      setErrorBanner(message);
    }
  }, [config, exportSettings, handlePause, metadata, revokeExportUrl, status]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (activeDialog) {
          setActiveDialog(null);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        } else if (startMenuOpen) {
          setStartMenuOpen(false);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (hasAudio) {
          if (status === 'playing') handlePause();
          else handlePlay();
        }
      } else if (e.key.toLowerCase() === 's') {
        if (hasAudio) handleStop();
      } else if (e.key === 'ArrowLeft') {
        if (hasAudio) handleSeek(Math.max(0, audioEngineRef.current!.getCurrentTime() - 5));
      } else if (e.key === 'ArrowRight') {
        if (hasAudio) handleSeek(Math.min(duration, audioEngineRef.current!.getCurrentTime() + 5));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleChangeVolume(volume + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleChangeVolume(volume - 0.05);
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'o') {
        audioInputRef.current?.click();
      } else if (e.key.toLowerCase() === 'f') {
        setIsFullscreen((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDialog,
    duration,
    handleChangeVolume,
    handlePause,
    handlePlay,
    handleSeek,
    handleStop,
    handleToggleMute,
    hasAudio,
    isFullscreen,
    startMenuOpen,
    status,
    volume,
  ]);

  const isRendering =
    exportProgress.phase === 'preparing' ||
    exportProgress.phase === 'encoding' ||
    exportProgress.phase === 'muxing' ||
    exportProgress.phase === 'validating';

  return (
    <div
      className="min-h-screen flex flex-col justify-between text-black"
      style={{
        backgroundColor: config.backgroundColor,
        ...(backgroundPreviewUrl
          ? {
              backgroundImage: `url(${backgroundPreviewUrl})`,
              backgroundSize:
                config.backgroundImageFit === 'tile'
                  ? 'auto'
                  : config.backgroundImageFit === 'stretch'
                    ? '100% 100%'
                    : config.backgroundImageFit,
              backgroundRepeat: config.backgroundImageFit === 'tile' ? 'repeat' : 'no-repeat',
              backgroundPosition: 'center',
            }
          : {}),
      }}
    >
      <input
        ref={audioInputRef}
        type="file"
        accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleLoadAudioFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={artworkInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUploadArtworkFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={backgroundInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUploadBackgroundFile(file);
          e.target.value = '';
        }}
      />

      <main className="flex-1 p-2 sm:p-3 flex flex-col gap-2 max-w-[1680px] w-full mx-auto">
        {!isFullscreen && (
          <div className="win95-raised px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold tracking-wide px-1.5 py-0.5 bg-[#000080] text-white">
                LIFE AH VISUALIZER
              </span>
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="win95-btn px-2.5 py-1 font-bold"
              >
                Open MP3 / WAV...
              </button>
              <button
                type="button"
                onClick={() => artworkInputRef.current?.click()}
                className="win95-btn px-2.5 py-1"
              >
                Upload Artwork...
              </button>
              <button
                type="button"
                onClick={() => backgroundInputRef.current?.click()}
                className="win95-btn px-2.5 py-1"
              >
                Background Image...
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className="win95-btn px-2.5 py-1"
              >
                Fullscreen Preview
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="win95-sunken bg-[#DFDFDF] px-2.5 py-1 font-mono text-[11px]">
                {hasAudio && metadata
                  ? `${metadata.format} | ${formatTimeWithHoursIfNeeded(currentTime)} / ${formatTimeWithHoursIfNeeded(duration)}`
                  : 'No Audio Disc Loaded'}
              </div>
              <button
                type="button"
                disabled={!hasAudio || isRendering}
                onClick={() => {
                  setActiveTab('export');
                  handleStartExport();
                }}
                className="win95-btn px-3 py-1 font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <span className="inline-block w-2 h-2 rounded-full bg-[#CC0000]" />
                <span>RENDER VIDEO</span>
              </button>
            </div>
          </div>
        )}

        {errorBanner && (
          <div className="win95-raised bg-[#F4D8D8] px-3 py-2 flex items-center justify-between gap-3 text-[12px]">
            <div className="flex items-center gap-2 text-[#880000] font-bold">
              <span>[!]</span>
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="win95-btn px-2 py-0.5 text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}

        <div
          className={
            isFullscreen
              ? 'fixed inset-0 z-40 bg-black flex flex-col items-center justify-center p-2'
              : 'grid grid-cols-1 xl:grid-cols-[1fr_370px] gap-3 items-start'
          }
        >
          <div
            className={
              isFullscreen
                ? 'w-full max-w-[1780px] relative'
                : 'win95-raised p-1.5 space-y-1.5'
            }
          >
            {!isFullscreen && (
              <div className="flex items-center justify-between px-1 text-[11px] font-bold">
                <span>LIVE 16:9 PREVIEW STAGE (1920×1080 OUTPUT MATCH)</span>
                <span className="font-mono text-[#404040]">
                  {isMinimized ? 'MINIMIZED' : status.toUpperCase()}
                </span>
              </div>
            )}

            <MainWindow
              audioEngine={audioEngineRef.current}
              renderer={rendererRef.current}
              config={config}
              metadata={metadata}
              status={status}
              currentTime={currentTime}
              duration={duration}
              volume={volume}
              muted={muted}
              hasAudio={hasAudio}
              artworkVersion={artworkVersion}
              backgroundVersion={backgroundVersion}
              isFullscreen={isFullscreen}
              isMinimized={isMinimized}
              isRendering={isRendering}
              onPlay={handlePlay}
              onPause={handlePause}
              onStop={handleStop}
              onPrevTrack={handlePrevTrack}
              onRewind={handleRewind}
              onFastForward={handleFastForward}
              onNextTrack={handleNextTrack}
              onSeek={handleSeek}
              onChangeVolume={handleChangeVolume}
              onToggleMute={handleToggleMute}
              onOpenAudioPicker={() => audioInputRef.current?.click()}
              onLoadAudioFile={handleLoadAudioFile}
              onEject={handleEject}
              onUploadArtworkFile={handleUploadArtworkFile}
              onTriggerArtworkPicker={() => artworkInputRef.current?.click()}
              onUpdateMetadata={handleUpdateMetadata}
              onToggleMinimize={() => setIsMinimized((v) => !v)}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              onToggleWaveform={() => handleUpdateConfig({ showWaveform: !config.showWaveform })}
              onToggleEqualizer={() =>
                handleUpdateConfig({ showEqualizer: !config.showEqualizer })
              }
              onToggleArtwork={() =>
                handleUpdateConfig({ showAlbumArtwork: !config.showAlbumArtwork })
              }
              onToggleDinoRunner={() =>
                handleUpdateConfig({ showDinoRunner: !config.showDinoRunner })
              }
              onFocusCustomization={() => {
                setIsFullscreen(false);
                setActiveTab('customize');
              }}
              onOpenTrackInfo={() => setActiveDialog('track-info')}
              onOpenVizSettings={() => setActiveDialog('viz-settings')}
              onOpenExportSettings={() => setActiveDialog('export-settings')}
              onOpenAbout={() => setActiveDialog('about')}
              onOpenShortcuts={() => setActiveDialog('shortcuts')}
              onSyncTimeFromEngine={setCurrentTime}
            />

            {isFullscreen && (
              <div className="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="win95-btn px-3 py-1 text-[12px] font-bold"
                >
                  Exit Fullscreen (ESC)
                </button>
              </div>
            )}
          </div>

          {!isFullscreen && (
            <aside className="win95-raised p-1">
              <div
                className="px-2 py-1 flex items-center justify-between text-white font-bold text-[12px]"
                style={{
                  background: `linear-gradient(90deg, ${config.titleBarColor}, ${config.titleBarGradientColor})`,
                }}
              >
                <span>Life Ah Visualizer — Studio Deck</span>
                <span className="text-[10px] font-mono">WIN95</span>
              </div>

              <div className="flex gap-1 px-2 pt-2 border-b border-white">
                <button
                  type="button"
                  onClick={() => setActiveTab('customize')}
                  className={`win95-tab px-3 py-1 text-[12px] ${
                    activeTab === 'customize' ? 'win95-tab-active' : ''
                  }`}
                >
                  Customize
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('export')}
                  className={`win95-tab px-3 py-1 text-[12px] ${
                    activeTab === 'export' ? 'win95-tab-active' : ''
                  }`}
                >
                  Export MP4
                </button>
              </div>

              <div className="p-2.5 max-h-[760px] overflow-y-auto">
                {activeTab === 'customize' ? (
                  <CustomizationPanel
                    config={config}
                    metadata={metadata}
                    hasBackgroundImage={Boolean(backgroundPreviewUrl)}
                    preserveCustomMetadata={preserveCustomMetadata}
                    onApplyPreset={handleApplyPreset}
                    onUpdateConfig={handleUpdateConfig}
                    onUpdateMetadata={handleUpdateMetadata}
                    onTogglePreserveMetadata={setPreserveCustomMetadata}
                    onTriggerArtworkPicker={() => artworkInputRef.current?.click()}
                    onClearArtwork={handleClearArtwork}
                    onTriggerBackgroundPicker={() => backgroundInputRef.current?.click()}
                    onClearBackground={handleClearBackground}
                    onResetDefaults={() => {
                      setConfig(createDefaultVisualConfig());
                      setMetadata((prev) => ({
                        ...prev,
                        artist: DEFAULT_METADATA.artist,
                        title: DEFAULT_METADATA.title,
                        album: DEFAULT_METADATA.album,
                      }));
                    }}
                  />
                ) : (
                  <ExportPanel
                    config={config}
                    settings={exportSettings}
                    progress={exportProgress}
                    hasAudio={hasAudio}
                    metadata={metadata}
                    exportedBlobUrl={exportedBlobUrl}
                    exportedByteSize={exportedByteSize}
                    exportedFileName={exportedFileName}
                    onUpdateConfig={handleUpdateConfig}
                    onUpdateSettings={(patch) =>
                      setExportSettings((prev) => ({ ...prev, ...patch }))
                    }
                    onStartExport={handleStartExport}
                    onCancelExport={handleCancelExport}
                  />
                )}
              </div>
            </aside>
          )}
        </div>
      </main>

      {!isFullscreen && (
        <footer className="relative win95-raised px-1.5 py-1 flex items-center justify-between gap-2 text-[12px] select-none">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStartMenuOpen((o) => !o)}
              className={`win95-btn px-2.5 py-0.5 font-bold flex items-center gap-1.5 ${
                startMenuOpen ? 'win95-btn-active' : ''
              }`}
            >
              <span className="inline-block w-3 h-3 bg-[#000080] border border-black" />
              <span>Start</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMinimized((v) => !v)}
              className={`win95-btn px-3 py-0.5 max-w-[240px] truncate ${
                !isMinimized ? 'win95-btn-active font-bold' : ''
              }`}
            >
              {config.windowTitle}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'customize' ? 'export' : 'customize'))}
              className="win95-btn px-3 py-0.5 hidden sm:inline-block"
            >
              Studio: {activeTab === 'customize' ? 'Customize' : 'Export MP4'}
            </button>
          </div>

          <div className="win95-sunken px-2.5 py-0.5 font-mono text-[11px] bg-[#C0C0C0]">
            {trayClock}
          </div>

          {startMenuOpen && (
            <div className="win95-raised absolute bottom-full left-1.5 mb-0.5 w-56 p-1 z-50 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  audioInputRef.current?.click();
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white cursor-pointer border-0 bg-transparent"
              >
                Open Audio File (MP3 / WAV)...
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  setActiveTab('customize');
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white cursor-pointer border-0 bg-transparent"
              >
                Customize Appearance
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  setActiveTab('export');
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white cursor-pointer border-0 bg-transparent"
              >
                MP4 Video Exporter
              </button>
              <div className="my-1 border-t border-[#808080] border-b border-b-white" />
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  setActiveDialog('shortcuts');
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white cursor-pointer border-0 bg-transparent"
              >
                Keyboard Shortcuts
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  setActiveDialog('about');
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#000080] hover:text-white cursor-pointer border-0 bg-transparent"
              >
                About Life Ah Visualizer
              </button>
            </div>
          )}
        </footer>
      )}

      <Dialogs
        activeDialog={activeDialog}
        metadata={hasAudio ? metadata : null}
        config={config}
        onClose={() => setActiveDialog(null)}
        onUpdateConfig={handleUpdateConfig}
        onSwitchToExportTab={() => setActiveTab('export')}
      />
    </div>
  );
}

export default App;

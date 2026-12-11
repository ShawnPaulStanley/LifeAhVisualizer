import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AudioEngine } from '../audio/AudioEngine';
import { computeSceneLayout, SCENE_HEIGHT, SCENE_WIDTH } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import { VideoRenderer } from '../rendering/VideoRenderer';
import type {
  MenuId,
  PlaybackStatus,
  PressedControl,
  TrackMetadata,
  VisualConfig,
} from '../types/station';
import { AlbumArtwork } from './AlbumArtwork';
import { DigitalTimer } from './DigitalTimer';
import { EqualizerVisualizer } from './EqualizerVisualizer';
import { MenuBar } from './MenuBar';
import { PlaybackControls } from './PlaybackControls';
import { ProgressBar } from './ProgressBar';
import { TitleBar } from './TitleBar';
import { TrackMetadataFields } from './TrackMetadata';
import { VolumeSlider } from './VolumeSlider';
import { WaveformVisualizer } from './WaveformVisualizer';

interface MainWindowProps {
  audioEngine: AudioEngine;
  renderer: VideoRenderer;
  config: VisualConfig;
  metadata: TrackMetadata | null;
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  hasAudio: boolean;
  artworkVersion: number;
  backgroundVersion: number;
  isFullscreen: boolean;
  isMinimized: boolean;
  isRendering?: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onPrevTrack: () => void;
  onRewind: () => void;
  onFastForward: () => void;
  onNextTrack: () => void;
  onSeek: (timeSec: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onOpenAudioPicker: () => void;
  onLoadAudioFile: (file: File) => void;
  onEject: () => void;
  onUploadArtworkFile: (file: File) => void;
  onTriggerArtworkPicker: () => void;
  onUpdateMetadata: (patch: Partial<Pick<TrackMetadata, 'artist' | 'title' | 'album'>>) => void;
  onToggleMinimize: () => void;
  onToggleFullscreen: () => void;
  onToggleWaveform: () => void;
  onToggleEqualizer: () => void;
  onToggleArtwork: () => void;
  onToggleDinoRunner: () => void;
  onFocusCustomization: () => void;
  onOpenTrackInfo: () => void;
  onOpenVizSettings: () => void;
  onOpenExportSettings: () => void;
  onOpenAbout: () => void;
  onOpenShortcuts: () => void;
  onSyncTimeFromEngine: (timeSec: number) => void;
}

export const MainWindow: React.FC<MainWindowProps> = ({
  audioEngine,
  renderer,
  config,
  metadata,
  status,
  currentTime,
  duration,
  volume,
  muted,
  hasAudio,
  artworkVersion,
  backgroundVersion,
  isFullscreen,
  isMinimized,
  isRendering = false,
  onPlay,
  onPause,
  onStop,
  onPrevTrack,
  onRewind,
  onFastForward,
  onNextTrack,
  onSeek,
  onChangeVolume,
  onToggleMute,
  onOpenAudioPicker,
  onLoadAudioFile,
  onEject,
  onUploadArtworkFile,
  onTriggerArtworkPicker,
  onUpdateMetadata,
  onToggleMinimize,
  onToggleFullscreen,
  onToggleWaveform,
  onToggleEqualizer,
  onToggleArtwork,
  onToggleDinoRunner,
  onFocusCustomization,
  onOpenTrackInfo,
  onOpenVizSettings,
  onOpenExportSettings,
  onOpenAbout,
  onOpenShortcuts,
  onSyncTimeFromEngine,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pressedControl, setPressedControl] = useState<PressedControl>(null);
  const [activeMenu, setActiveMenu] = useState<MenuId | null>(null);
  const [draggingAudio, setDraggingAudio] = useState(false);

  const layout = useMemo(() => computeSceneLayout(config), [config]);

  const latestRef = useRef({
    config,
    metadata,
    status,
    currentTime,
    duration,
    volume,
    muted,
    hasAudio,
    pressedControl,
    activeMenu,
    isMinimized,
    artworkVersion,
    backgroundVersion,
    onSyncTimeFromEngine,
  });

  latestRef.current = {
    config,
    metadata,
    status,
    currentTime,
    duration,
    volume,
    muted,
    hasAudio,
    pressedControl,
    activeMenu,
    isMinimized,
    artworkVersion,
    backgroundVersion,
    onSyncTimeFromEngine,
  };

  useEffect(() => {
    const drawOnce = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { alpha: false });
      const cur = latestRef.current;
      if (!ctx) return;

      const liveTime = cur.status === 'playing' ? audioEngine.getCurrentTime() : cur.currentTime;
      const analysis = audioEngine.getAnalysisFrame();
      renderer.renderFrame(ctx, {
        config: cur.config,
        metadata: cur.metadata,
        status: cur.status,
        currentTime: liveTime,
        duration: cur.duration,
        volume: cur.volume,
        muted: cur.muted,
        analysis,
        animTime: liveTime,
        pressedControl: cur.pressedControl,
        activeMenu: cur.activeMenu,
        hasAudio: cur.hasAudio,
        isMinimized: cur.isMinimized,
      });
    };

    drawOnce();

    if (status !== 'playing' || isRendering) {
      return;
    }

    let rafId = 0;
    let lastUiSync = 0;

    const renderLoop = (nowMs: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { alpha: false });
      const cur = latestRef.current;

      if (ctx) {
        const liveTime = audioEngine.getCurrentTime();
        if (nowMs - lastUiSync > 120) {
          lastUiSync = nowMs;
          cur.onSyncTimeFromEngine(liveTime);
        }

        const analysis = audioEngine.getAnalysisFrame();
        renderer.renderFrame(ctx, {
          config: cur.config,
          metadata: cur.metadata,
          status: cur.status,
          currentTime: liveTime,
          duration: cur.duration,
          volume: cur.volume,
          muted: cur.muted,
          analysis,
          animTime: liveTime,
          pressedControl: cur.pressedControl,
          activeMenu: cur.activeMenu,
          hasAudio: cur.hasAudio,
          isMinimized: cur.isMinimized,
        });
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [
    audioEngine,
    renderer,
    status,
    isRendering,
    config,
    metadata,
    currentTime,
    duration,
    volume,
    muted,
    hasAudio,
    artworkVersion,
    backgroundVersion,
    pressedControl,
    activeMenu,
    isMinimized,
  ]);

  return (
    <div
      className="relative w-full aspect-video select-none overflow-hidden win95-sunken bg-black"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDraggingAudio(true);
        }
      }}
      onDragLeave={() => setDraggingAudio(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingAudio(false);
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        if (file.type.startsWith('image/')) {
          onUploadArtworkFile(file);
        } else {
          onLoadAudioFile(file);
        }
      }}
    >
      <canvas
        ref={canvasRef}
        width={SCENE_WIDTH}
        height={SCENE_HEIGHT}
        className="w-full h-full block"
      />

      {draggingAudio && (
        <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center pointer-events-none">
          <div className="win95-raised px-6 py-4 text-black text-sm font-bold">
            Drop MP3 / WAV Audio or Album Artwork to Load
          </div>
        </div>
      )}

      {isMinimized ? (
        <button
          type="button"
          aria-label="Restore CD Player window"
          title="Click to restore CD Player"
          style={rectToPercentStyle({ x: 168, y: 1026, w: 420, h: 44 })}
          className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
          onClick={onToggleMinimize}
        />
      ) : (
        <>
          <TitleBar
            minBtn={layout.minBtn}
            maxBtn={layout.maxBtn}
            closeBtn={layout.closeBtn}
            windowTitle={config.windowTitle}
            onMinimize={onToggleMinimize}
            onMaximize={onToggleFullscreen}
            onClose={hasAudio ? onEject : onToggleMinimize}
            onPressChange={setPressedControl}
          />

          <MenuBar
            menuItems={layout.menuItems}
            activeMenu={activeMenu}
            config={config}
            hasAudio={hasAudio}
            isFullscreen={isFullscreen}
            onToggleMenu={setActiveMenu}
            onOpenAudio={onOpenAudioPicker}
            onEject={onEject}
            onOpenTrackInfo={onOpenTrackInfo}
            onToggleWaveform={onToggleWaveform}
            onToggleEqualizer={onToggleEqualizer}
            onToggleArtwork={onToggleArtwork}
            onToggleDinoRunner={onToggleDinoRunner}
            onToggleFullscreen={onToggleFullscreen}
            onFocusCustomization={onFocusCustomization}
            onOpenVizSettings={onOpenVizSettings}
            onOpenExportSettings={onOpenExportSettings}
            onOpenAbout={onOpenAbout}
            onOpenShortcuts={onOpenShortcuts}
          />

          <AlbumArtwork
            rect={layout.albumArtImage}
            visible={config.showAlbumArtwork}
            onUploadArtworkFile={onUploadArtworkFile}
            onTriggerArtworkPicker={onTriggerArtworkPicker}
          />

          <DigitalTimer
            rect={layout.timerBox}
            currentTime={currentTime}
            duration={duration}
            status={status}
          />

          <WaveformVisualizer
            rect={layout.waveformRect}
            visible={config.showWaveform}
            onOpenSettings={onOpenVizSettings}
          />

          <EqualizerVisualizer
            rect={layout.equalizerRect}
            visible={config.showEqualizer}
            onOpenSettings={onOpenVizSettings}
          />

          <TrackMetadataFields
            artistRect={layout.artistField}
            titleRect={layout.titleField}
            albumRect={layout.albumField}
            metadata={metadata}
            config={config}
            onUpdateMetadata={onUpdateMetadata}
          />

          <ProgressBar
            trackRect={layout.progressTrack}
            duration={duration}
            hasAudio={hasAudio}
            onSeek={onSeek}
          />

          <PlaybackControls
            buttons={layout.buttons}
            visible={config.showPlaybackControls}
            hasAudio={hasAudio}
            status={status}
            onPlay={onPlay}
            onPause={onPause}
            onStop={onStop}
            onPrevTrack={onPrevTrack}
            onRewind={onRewind}
            onFastForward={onFastForward}
            onNextTrack={onNextTrack}
            onEjectOrOpen={onOpenAudioPicker}
            onPressChange={setPressedControl}
          />

          <VolumeSlider
            muteBtn={layout.muteBtn}
            trackRect={layout.volumeTrack}
            visible={config.showPlaybackControls}
            volume={volume}
            muted={muted}
            onToggleMute={onToggleMute}
            onChangeVolume={onChangeVolume}
            onPressChange={setPressedControl}
          />
        </>
      )}
    </div>
  );
};

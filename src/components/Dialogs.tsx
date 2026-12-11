import React from 'react';
import { formatTimeWithHoursIfNeeded } from '../rendering/VideoRenderer';
import type { ActiveDialog, TrackMetadata, VisualConfig } from '../types/station';

interface DialogsProps {
  activeDialog: ActiveDialog;
  metadata: TrackMetadata | null;
  config: VisualConfig;
  onClose: () => void;
  onUpdateConfig: (patch: Partial<VisualConfig>) => void;
  onSwitchToExportTab: () => void;
}

export const Dialogs: React.FC<DialogsProps> = ({
  activeDialog,
  metadata,
  config,
  onClose,
  onUpdateConfig,
  onSwitchToExportTab,
}) => {
  if (!activeDialog) return null;

  const titles: Record<Exclude<ActiveDialog, null>, string> = {
    'track-info': 'Disc & Track Information',
    'viz-settings': 'Visualization Settings',
    'export-settings': 'MP4 Export Settings',
    about: 'About CD Player — Life Ah Visualizer',
    shortcuts: 'Keyboard Shortcuts',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="win95-raised w-full max-w-md text-black text-[12px] p-1">
        <div
          className="px-2 py-1 flex items-center justify-between text-white font-bold mb-2"
          style={{
            background: `linear-gradient(90deg, ${config.titleBarColor}, ${config.titleBarGradientColor})`,
          }}
        >
          <span>{titles[activeDialog]}</span>
          <button
            type="button"
            onClick={onClose}
            className="win95-btn w-5 h-5 flex items-center justify-center text-black font-bold leading-none"
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>

        <div className="px-3 pb-3 space-y-3">
          {activeDialog === 'track-info' && (
            <div className="space-y-2">
              {metadata ? (
                <div className="win95-sunken bg-white p-2.5 space-y-1 font-mono text-[11px]">
                  <div>
                    <strong>Title:</strong> {metadata.title}
                  </div>
                  <div>
                    <strong>Artist:</strong> {metadata.artist}
                  </div>
                  <div>
                    <strong>Album:</strong> {metadata.album}
                  </div>
                  {metadata.year && (
                    <div>
                      <strong>Year:</strong> {metadata.year}
                    </div>
                  )}
                  <div>
                    <strong>File:</strong> {metadata.fileName} (
                    {(metadata.fileSize / (1024 * 1024)).toFixed(2)} MB)
                  </div>
                  <div>
                    <strong>Format:</strong> {metadata.format} | {metadata.sampleRate} Hz |{' '}
                    {metadata.channels === 1 ? 'Mono' : 'Stereo'}
                  </div>
                  <div>
                    <strong>Duration:</strong> {formatTimeWithHoursIfNeeded(metadata.duration)}
                  </div>
                </div>
              ) : (
                <p>No audio track is currently loaded. Use Disc → Open Audio File to load an MP3 or WAV.</p>
              )}
            </div>
          )}

          {activeDialog === 'viz-settings' && (
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between">
                  <label htmlFor="dlg-thick">Waveform Thickness</label>
                  <span className="font-mono">{config.waveformThickness}px</span>
                </div>
                <input
                  id="dlg-thick"
                  type="range"
                  min={1}
                  max={7}
                  step={1}
                  value={config.waveformThickness}
                  onChange={(e) => onUpdateConfig({ waveformThickness: Number(e.target.value) })}
                  className="w-full accent-[#000080]"
                />
              </div>

              <div>
                <div className="flex justify-between">
                  <label htmlFor="dlg-wh">Waveform Height</label>
                  <span className="font-mono">{Math.round(config.waveformHeight * 100)}%</span>
                </div>
                <input
                  id="dlg-wh"
                  type="range"
                  min={0.4}
                  max={1.6}
                  step={0.05}
                  value={config.waveformHeight}
                  onChange={(e) => onUpdateConfig({ waveformHeight: Number(e.target.value) })}
                  className="w-full accent-[#000080]"
                />
              </div>

              <div>
                <div className="flex justify-between">
                  <label htmlFor="dlg-eqbars">Equalizer Bar Count</label>
                  <span className="font-mono">{config.eqBarCount} bars</span>
                </div>
                <input
                  id="dlg-eqbars"
                  type="range"
                  min={8}
                  max={48}
                  step={2}
                  value={config.eqBarCount}
                  onChange={(e) => onUpdateConfig({ eqBarCount: Number(e.target.value) })}
                  className="w-full accent-[#000080]"
                />
              </div>

              <div>
                <div className="flex justify-between">
                  <label htmlFor="dlg-eqh">Equalizer Height</label>
                  <span className="font-mono">{Math.round(config.eqHeight * 100)}%</span>
                </div>
                <input
                  id="dlg-eqh"
                  type="range"
                  min={0.4}
                  max={1.4}
                  step={0.05}
                  value={config.eqHeight}
                  onChange={(e) => onUpdateConfig({ eqHeight: Number(e.target.value) })}
                  className="w-full accent-[#000080]"
                />
              </div>

              <div>
                <div className="flex justify-between">
                  <label htmlFor="dlg-int">Animation Intensity</label>
                  <span className="font-mono">{config.visualizationIntensity.toFixed(2)}x</span>
                </div>
                <input
                  id="dlg-int"
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={config.visualizationIntensity}
                  onChange={(e) =>
                    onUpdateConfig({ visualizationIntensity: Number(e.target.value) })
                  }
                  className="w-full accent-[#000080]"
                />
              </div>
            </div>
          )}

          {activeDialog === 'export-settings' && (
            <div className="space-y-2">
              <p>
                Configure scene elements for both the live preview and your 1080p/720p 30/60 FPS H.264/AAC MP4 video export:
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showPlaybackControls}
                  onChange={(e) => onUpdateConfig({ showPlaybackControls: e.target.checked })}
                />
                <span>Show Playback Controls & Volume</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showAlbumArtwork}
                  onChange={(e) => onUpdateConfig({ showAlbumArtwork: e.target.checked })}
                />
                <span>Show Album Artwork</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showWaveform}
                  onChange={(e) => onUpdateConfig({ showWaveform: e.target.checked })}
                />
                <span>Show Horizontal Waveform</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showEqualizer}
                  onChange={(e) => onUpdateConfig({ showEqualizer: e.target.checked })}
                />
                <span>Show Pixelated Equalizer</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showRecIndicator}
                  onChange={(e) => onUpdateConfig({ showRecIndicator: e.target.checked })}
                />
                <span>Show REC Indicator</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showDinoRunner}
                  onChange={(e) => onUpdateConfig({ showDinoRunner: e.target.checked })}
                />
                <span>Show Dino Runner Loop</span>
              </label>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSwitchToExportTab();
                    onClose();
                  }}
                  className="win95-btn px-3 py-1 font-bold"
                >
                  Open Export & Render Panel
                </button>
              </div>
            </div>
          )}

          {activeDialog === 'about' && (
            <div className="space-y-2">
              <div className="font-bold text-[14px]">Life Ah Visualizer — Retro CD Player</div>
              <p>
                Nostalgic Windows 95 desktop audio player, real-time Web Audio visualizer, and client-side MP4 video exporter.
              </p>
              <div className="win95-sunken bg-white p-2 text-[11px] space-y-1">
                <div>Audio Pipeline: Web Audio API (AnalyserNode + Deterministic FFT)</div>
                <div>Video Export: 1920×1080 / 1280×720 @ 30 / 60 FPS H.264 / AAC MP4</div>
                <div>Privacy: 100% browser-local processing; no files leave your machine.</div>
              </div>
            </div>
          )}

          {activeDialog === 'shortcuts' && (
            <div className="win95-sunken bg-white p-2.5 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between">
                <span>Play / Pause</span>
                <strong>Space</strong>
              </div>
              <div className="flex justify-between">
                <span>Stop & Reset</span>
                <strong>S</strong>
              </div>
              <div className="flex justify-between">
                <span>Skip Backward / Forward (5s)</span>
                <strong>← / →</strong>
              </div>
              <div className="flex justify-between">
                <span>Volume Up / Down</span>
                <strong>↑ / ↓</strong>
              </div>
              <div className="flex justify-between">
                <span>Mute / Unmute</span>
                <strong>M</strong>
              </div>
              <div className="flex justify-between">
                <span>Open Audio File</span>
                <strong>O</strong>
              </div>
              <div className="flex justify-between">
                <span>Toggle Fullscreen Preview</span>
                <strong>F</strong>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button type="button" onClick={onClose} className="win95-btn px-5 py-1 font-bold">
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

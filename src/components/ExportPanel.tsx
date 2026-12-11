import React from 'react';
import { formatTimeWithHoursIfNeeded } from '../rendering/VideoRenderer';
import type { ExportProgress, ExportSettings, TrackMetadata, VisualConfig } from '../types/station';

interface ExportPanelProps {
  config: VisualConfig;
  settings: ExportSettings;
  progress: ExportProgress;
  hasAudio: boolean;
  metadata: TrackMetadata | null;
  exportedBlobUrl: string | null;
  exportedByteSize: number;
  exportedFileName: string;
  onUpdateConfig: (patch: Partial<VisualConfig>) => void;
  onUpdateSettings: (patch: Partial<ExportSettings>) => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  config,
  settings,
  progress,
  hasAudio,
  metadata,
  exportedBlobUrl,
  exportedByteSize,
  exportedFileName,
  onUpdateConfig,
  onUpdateSettings,
  onStartExport,
  onCancelExport,
}) => {
  const isRendering =
    progress.phase === 'preparing' ||
    progress.phase === 'encoding' ||
    progress.phase === 'muxing' ||
    progress.phase === 'validating';

  return (
    <div className="space-y-3 text-[12px] text-black">
      <fieldset className="win95-fieldset space-y-2">
        <legend className="px-1 font-bold">Video Format Specifications</legend>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-bold mb-0.5" htmlFor="exp-res">
              Resolution
            </label>
            <select
              id="exp-res"
              value={settings.resolution}
              onChange={(e) =>
                onUpdateSettings({ resolution: e.target.value as ExportSettings['resolution'] })
              }
              disabled={isRendering}
              className="win95-input w-full px-1.5 py-1"
            >
              <option value="1080p">1920 × 1080 (1080p)</option>
              <option value="720p">1280 × 720 (720p Fast)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-0.5" htmlFor="exp-fps">
              Frame Rate
            </label>
            <select
              id="exp-fps"
              value={settings.fps}
              onChange={(e) =>
                onUpdateSettings({ fps: Number(e.target.value) as ExportSettings['fps'] })
              }
              disabled={isRendering}
              className="win95-input w-full px-1.5 py-1"
            >
              <option value={30}>30 FPS (Fast)</option>
              <option value={60}>60 FPS (Smooth)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="exp-filename">
            Video Filename (.mp4)
          </label>
          <input
            id="exp-filename"
            type="text"
            disabled={isRendering}
            value={settings.filename}
            onChange={(e) => onUpdateSettings({ filename: e.target.value })}
            placeholder="life-ah-visualizer-video"
            className="win95-input w-full px-1.5 py-1"
          />
        </div>

        <div className="win95-sunken bg-[#DFDFDF] px-2 py-1.5 text-[11px] flex justify-between">
          <span>Codec: H.264 + AAC ({settings.fps} FPS)</span>
          <span>
            {hasAudio && metadata
              ? `Duration: ${formatTimeWithHoursIfNeeded(metadata.duration)}`
              : 'No audio loaded'}
          </span>
        </div>
      </fieldset>

      <fieldset className="win95-fieldset">
        <legend className="px-1 font-bold">Visible Scene Elements (Synced w/ Preview)</legend>
        <div className="grid grid-cols-1 gap-1 pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showPlaybackControls}
              onChange={(e) => onUpdateConfig({ showPlaybackControls: e.target.checked })}
            />
            <span>Show Playback Controls & Volume</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showAlbumArtwork}
              onChange={(e) => onUpdateConfig({ showAlbumArtwork: e.target.checked })}
            />
            <span>Show Album Artwork & CD Bay</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showWaveform}
              onChange={(e) => onUpdateConfig({ showWaveform: e.target.checked })}
            />
            <span>Show Horizontal Waveform</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showEqualizer}
              onChange={(e) => onUpdateConfig({ showEqualizer: e.target.checked })}
            />
            <span>Show Pixelated Equalizer</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showRecIndicator}
              onChange={(e) => onUpdateConfig({ showRecIndicator: e.target.checked })}
            />
            <span>Show REC Indicator</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRendering}
              checked={config.showDinoRunner}
              onChange={(e) => onUpdateConfig({ showDinoRunner: e.target.checked })}
            />
            <span>Show Dino Runner Loop</span>
          </label>
        </div>
      </fieldset>

      <div className="space-y-2">
        {!isRendering ? (
          <button
            type="button"
            disabled={!hasAudio}
            onClick={onStartExport}
            className="win95-btn w-full py-2.5 px-3 font-bold text-[13px] tracking-wide flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#CC0000] border border-black" />
            <span>[ RENDER VIDEO ]</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onCancelExport}
            className="win95-btn w-full py-2.5 px-3 font-bold text-[13px] text-[#990000]"
          >
            [ CANCEL RENDER ]
          </button>
        )}

        {progress.phase !== 'idle' && (
          <div className="win95-sunken bg-[#EFEFEF] p-2 space-y-1.5">
            <div className="flex items-center justify-between font-bold">
              <span>{progress.statusMessage}</span>
              <span className="font-mono">{Math.round(progress.percent)}%</span>
            </div>

            <div className="win95-sunken bg-white h-4 p-0.5">
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, progress.percent))}%`,
                  backgroundColor:
                    progress.phase === 'error'
                      ? '#B00020'
                      : progress.phase === 'done'
                        ? '#008000'
                        : '#000080',
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#404040] font-mono">
              <span>
                Frames: {progress.currentFrame}/{progress.totalFrames}
              </span>
              <span>
                {progress.etaSeconds !== null && isRendering
                  ? `ETA: ${formatTimeWithHoursIfNeeded(progress.etaSeconds)}`
                  : `Elapsed: ${progress.elapsedSeconds.toFixed(1)}s`}
              </span>
            </div>

            {progress.encoderBackend && (
              <div className="text-[10px] text-[#505050]">
                Pipeline:{' '}
                {progress.encoderBackend === 'webcodecs'
                  ? 'WebCodecs (H.264 + AAC) + mp4-muxer'
                  : 'FFmpeg.wasm (libx264 + AAC)'}
              </div>
            )}

            {progress.phase === 'error' && progress.errorMessage && (
              <div className="bg-[#FFE5E5] border border-[#AA0000] text-[#880000] p-1.5 text-[11px]">
                {progress.errorMessage}
              </div>
            )}
          </div>
        )}

        {progress.phase === 'done' && exportedBlobUrl && (
          <div className="win95-raised bg-[#D8E8D8] p-2 space-y-1.5">
            <div className="text-[11px] font-bold text-[#005500]">
              MP4 Ready & Validated ({formatBytes(exportedByteSize)})
            </div>
            <a
              href={exportedBlobUrl}
              download={exportedFileName}
              className="win95-btn w-full py-2 px-3 font-bold text-center block text-black no-underline"
            >
              Download {exportedFileName}
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

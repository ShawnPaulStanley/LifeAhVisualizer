import React from 'react';
import { FONT_OPTIONS, THEME_PRESETS } from '../constants/themes';
import type {
  BackgroundFitMode,
  DinoStyleMode,
  RetroFontId,
  ThemePresetId,
  TrackMetadata,
  VisualConfig,
} from '../types/station';

interface CustomizationPanelProps {
  config: VisualConfig;
  metadata: TrackMetadata;
  hasBackgroundImage: boolean;
  preserveCustomMetadata: boolean;
  onApplyPreset: (presetId: ThemePresetId) => void;
  onUpdateConfig: (patch: Partial<VisualConfig>) => void;
  onUpdateMetadata: (patch: Partial<Pick<TrackMetadata, 'artist' | 'title' | 'album'>>) => void;
  onTogglePreserveMetadata: (preserve: boolean) => void;
  onTriggerArtworkPicker: () => void;
  onClearArtwork: () => void;
  onTriggerBackgroundPicker: () => void;
  onClearBackground: () => void;
  onResetDefaults: () => void;
}

export const CustomizationPanel: React.FC<CustomizationPanelProps> = ({
  config,
  metadata,
  hasBackgroundImage,
  preserveCustomMetadata,
  onApplyPreset,
  onUpdateConfig,
  onUpdateMetadata,
  onTogglePreserveMetadata,
  onTriggerArtworkPicker,
  onClearArtwork,
  onTriggerBackgroundPicker,
  onClearBackground,
  onResetDefaults,
}) => {
  const colorFields: { key: keyof VisualConfig; label: string }[] = [
    { key: 'backgroundColor', label: 'Desktop Bg' },
    { key: 'windowColor', label: 'Window Face' },
    { key: 'titleBarColor', label: 'Title Bar Left' },
    { key: 'titleBarGradientColor', label: 'Title Bar Right' },
    { key: 'waveformColor', label: 'Waveform' },
    { key: 'equalizerColor', label: 'Equalizer' },
    { key: 'timerColor', label: 'Digital Timer' },
  ];

  return (
    <div className="space-y-3 text-[12px] text-black">
      <fieldset className="win95-fieldset">
        <legend className="px-1 font-bold">Preset Themes</legend>
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((id) => {
            const p = THEME_PRESETS[id];
            const active = config.presetId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onApplyPreset(id)}
                className={`win95-btn px-2 py-1.5 flex items-center justify-between text-left ${
                  active ? 'win95-btn-active font-bold' : ''
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block w-3.5 h-3.5 border border-black shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${p.titleBarColor} 0%, ${p.waveformColor} 100%)`,
                    }}
                  />
                  <span>{p.name}</span>
                </span>
                {active && <span className="text-[10px] font-bold">[ACTIVE]</span>}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="win95-fieldset space-y-2">
        <legend className="px-1 font-bold">Player & Track Metadata</legend>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="cfg-window-title">
            Window Title
          </label>
          <input
            id="cfg-window-title"
            type="text"
            value={config.windowTitle}
            onChange={(e) => onUpdateConfig({ windowTitle: e.target.value })}
            className="win95-input w-full px-1.5 py-1"
          />
        </div>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="cfg-artist">
            Artist Name
          </label>
          <input
            id="cfg-artist"
            type="text"
            placeholder="Artist name"
            value={metadata.artist}
            onChange={(e) => onUpdateMetadata({ artist: e.target.value })}
            className="win95-input w-full px-1.5 py-1"
          />
        </div>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="cfg-title">
            Track Title
          </label>
          <input
            id="cfg-title"
            type="text"
            placeholder="Track title"
            value={metadata.title}
            onChange={(e) => onUpdateMetadata({ title: e.target.value })}
            className="win95-input w-full px-1.5 py-1"
          />
        </div>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="cfg-album">
            Description / Album
          </label>
          <input
            id="cfg-album"
            type="text"
            placeholder="Description or album"
            value={metadata.album}
            onChange={(e) => onUpdateMetadata({ album: e.target.value })}
            className="win95-input w-full px-1.5 py-1"
          />
        </div>

        <label className="flex items-center gap-1.5 cursor-pointer pt-0.5">
          <input
            type="checkbox"
            checked={preserveCustomMetadata}
            onChange={(e) => onTogglePreserveMetadata(e.target.checked)}
          />
          <span>Keep custom text when loading files</span>
        </label>

        <div className="pt-1 flex flex-wrap gap-1.5 items-center">
          <button type="button" onClick={onTriggerArtworkPicker} className="win95-btn px-2.5 py-1">
            Upload Artwork...
          </button>
          {metadata.artworkUrl && (
            <button type="button" onClick={onClearArtwork} className="win95-btn px-2.5 py-1">
              Clear Art
            </button>
          )}
          <label className="flex items-center gap-1.5 ml-auto cursor-pointer">
            <input
              type="checkbox"
              checked={config.pixelateArtwork}
              onChange={(e) => onUpdateConfig({ pixelateArtwork: e.target.checked })}
            />
            <span>Pixelate Art</span>
          </label>
        </div>
      </fieldset>

      <fieldset className="win95-fieldset space-y-2">
        <legend className="px-1 font-bold">Desktop Background & Colours</legend>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTriggerBackgroundPicker}
            className="win95-btn px-2.5 py-1"
          >
            Background Image...
          </button>
          {hasBackgroundImage && (
            <button type="button" onClick={onClearBackground} className="win95-btn px-2.5 py-1">
              Clear Bg
            </button>
          )}
          <select
            aria-label="Background Image Fit"
            value={config.backgroundImageFit}
            onChange={(e) =>
              onUpdateConfig({ backgroundImageFit: e.target.value as BackgroundFitMode })
            }
            className="win95-input px-1.5 py-1 ml-auto"
          >
            <option value="cover">Cover (16:9)</option>
            <option value="contain">Contain</option>
            <option value="stretch">Stretch</option>
            <option value="tile">Win95 Tile</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 pt-1">
          {colorFields.map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between gap-1 cursor-pointer">
              <span className="truncate">{label}</span>
              <input
                type="color"
                aria-label={label}
                value={String(config[key])}
                onChange={(e) => onUpdateConfig({ [key]: e.target.value })}
                className="w-8 h-5 p-0 border border-black bg-transparent cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="win95-fieldset space-y-1.5">
        <legend className="px-1 font-bold">Dino Runner Animation</legend>
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showDinoRunner}
              onChange={(e) => onUpdateConfig({ showDinoRunner: e.target.checked })}
            />
            <span>Show Dino Loop</span>
          </label>
          <select
            aria-label="Dino Runner Style"
            value={config.dinoStyle}
            onChange={(e) => onUpdateConfig({ dinoStyle: e.target.value as DinoStyleMode })}
            className="win95-input px-1.5 py-1"
          >
            <option value="classic">Classic Chrome Dino</option>
            <option value="theme">Match Theme LCD</option>
          </select>
        </div>
      </fieldset>

      <fieldset className="win95-fieldset space-y-2">
        <legend className="px-1 font-bold">Font & Visualization</legend>

        <div>
          <label className="block font-bold mb-0.5" htmlFor="cfg-font">
            Font Style
          </label>
          <select
            id="cfg-font"
            value={config.fontStyle}
            onChange={(e) => onUpdateConfig({ fontStyle: e.target.value as RetroFontId })}
            className="win95-input w-full px-1.5 py-1"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex justify-between">
            <label htmlFor="cfg-viz-size">Display Deck Size</label>
            <span className="font-mono">{Math.round(config.visualizationSize * 100)}%</span>
          </div>
          <input
            id="cfg-viz-size"
            type="range"
            min={0.75}
            max={1.35}
            step={0.05}
            value={config.visualizationSize}
            onChange={(e) => onUpdateConfig({ visualizationSize: Number(e.target.value) })}
            className="w-full accent-[#000080]"
          />
        </div>

        <div>
          <div className="flex justify-between">
            <label htmlFor="cfg-viz-intensity">Animation Intensity</label>
            <span className="font-mono">{config.visualizationIntensity.toFixed(2)}x</span>
          </div>
          <input
            id="cfg-viz-intensity"
            type="range"
            min={0.4}
            max={2.0}
            step={0.05}
            value={config.visualizationIntensity}
            onChange={(e) => onUpdateConfig({ visualizationIntensity: Number(e.target.value) })}
            className="w-full accent-[#000080]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between">
              <label htmlFor="cfg-wave-thick">Wave Line</label>
              <span className="font-mono">{config.waveformThickness}px</span>
            </div>
            <input
              id="cfg-wave-thick"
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
              <label htmlFor="cfg-wave-h">Wave Height</label>
              <span className="font-mono">{Math.round(config.waveformHeight * 100)}%</span>
            </div>
            <input
              id="cfg-wave-h"
              type="range"
              min={0.4}
              max={1.6}
              step={0.05}
              value={config.waveformHeight}
              onChange={(e) => onUpdateConfig({ waveformHeight: Number(e.target.value) })}
              className="w-full accent-[#000080]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between">
              <label htmlFor="cfg-eq-bars">EQ Bars</label>
              <span className="font-mono">{config.eqBarCount}</span>
            </div>
            <input
              id="cfg-eq-bars"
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
              <label htmlFor="cfg-eq-h">EQ Height</label>
              <span className="font-mono">{Math.round(config.eqHeight * 100)}%</span>
            </div>
            <input
              id="cfg-eq-h"
              type="range"
              min={0.4}
              max={1.4}
              step={0.05}
              value={config.eqHeight}
              onChange={(e) => onUpdateConfig({ eqHeight: Number(e.target.value) })}
              className="w-full accent-[#000080]"
            />
          </div>
        </div>
      </fieldset>

      <div className="flex justify-end">
        <button type="button" onClick={onResetDefaults} className="win95-btn px-3 py-1">
          Reset Classic Win95 Defaults
        </button>
      </div>
    </div>
  );
};

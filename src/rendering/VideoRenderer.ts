import { computeSceneLayout, SCENE_HEIGHT, SCENE_WIDTH, type Rect, type SceneLayout } from '../constants/layout';
import { FONT_OPTIONS } from '../constants/themes';
import type {
  AudioAnalysisFrame,
  MenuId,
  PlaybackStatus,
  PressedControl,
  TrackMetadata,
  VisualConfig,
} from '../types/station';
import { drawDinoRunner } from './DinoRunner';
import {
  drawCheckboxCheckmark,
  drawLcdTimeString,
  drawPixelCdIcon,
  drawTransportGlyph,
  drawWindowControlGlyph,
  measureLcdTimeWidth,
} from './PixelIcons';

export interface RenderSceneState {
  config: VisualConfig;
  metadata: TrackMetadata | null;
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  analysis: AudioAnalysisFrame;
  animTime: number;
  pressedControl?: PressedControl;
  activeMenu?: MenuId | null;
  hasAudio: boolean;
  isMinimized?: boolean;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimeWithHoursIfNeeded(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getFontFamily(config: VisualConfig): string {
  return (
    FONT_OPTIONS.find((f) => f.id === config.fontStyle)?.canvasFontFamily ??
    '"Pixelated MS Sans Serif", "Microsoft Sans Serif", Tahoma, sans-serif'
  );
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && ctx.measureText(text.slice(0, end) + '...').width > maxWidth) {
    end--;
  }
  return end > 0 ? text.slice(0, end) + '...' : '';
}

function drawRaisedBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  config: VisualConfig,
  fill?: string,
  borderPx = 2
): void {
  const { x, y, w, h } = rect;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  const p = borderPx;
  ctx.fillStyle = config.bevelHighlight;
  ctx.fillRect(x, y, w, p);
  ctx.fillRect(x, y, p, h);
  ctx.fillStyle = config.bevelDark;
  ctx.fillRect(x, y + h - p, w, p);
  ctx.fillRect(x + w - p, y, p, h);
  ctx.fillStyle = config.bevelLight;
  ctx.fillRect(x + p, y + p, w - p * 2, p);
  ctx.fillRect(x + p, y + p, p, h - p * 2);
  ctx.fillStyle = config.bevelShadow;
  ctx.fillRect(x + p, y + h - p * 2, w - p * 2, p);
  ctx.fillRect(x + w - p * 2, y + p, p, h - p * 2);
}

function drawSunkenBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  config: VisualConfig,
  fill?: string,
  borderPx = 2
): void {
  const { x, y, w, h } = rect;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  const p = borderPx;
  ctx.fillStyle = config.bevelShadow;
  ctx.fillRect(x, y, w, p);
  ctx.fillRect(x, y, p, h);
  ctx.fillStyle = config.bevelHighlight;
  ctx.fillRect(x, y + h - p, w, p);
  ctx.fillRect(x + w - p, y, p, h);
  ctx.fillStyle = config.bevelDark;
  ctx.fillRect(x + p, y + p, w - p * 2, p);
  ctx.fillRect(x + p, y + p, p, h - p * 2);
  ctx.fillStyle = config.bevelLight;
  ctx.fillRect(x + p, y + h - p * 2, w - p * 2, p);
  ctx.fillRect(x + w - p * 2, y + p, p, h - p * 2);
}

function drawThinSunkenBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  config: VisualConfig,
  fill?: string
): void {
  const { x, y, w, h } = rect;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = config.bevelShadow;
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h);
  ctx.fillStyle = config.bevelHighlight;
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
}

export class VideoRenderer {
  private artworkImage: HTMLImageElement | ImageBitmap | null = null;
  private artworkSourceUrl: string | null = null;
  private backgroundImage: HTMLImageElement | ImageBitmap | null = null;
  private backgroundSourceUrl: string | null = null;
  private pixelatedCanvas: HTMLCanvasElement | null = null;
  private staticLayerCanvas: HTMLCanvasElement | null = null;
  private staticLayerKey = '';
  private eqPeaks: Float32Array = new Float32Array(64);
  private lastAnalysisTime = -1;

  public resetVisualState(): void {
    this.eqPeaks.fill(0);
    this.lastAnalysisTime = -1;
  }

  public setArtworkImage(
    img: HTMLImageElement | ImageBitmap | null,
    sourceUrl: string | null
  ): void {
    this.artworkImage = img;
    this.artworkSourceUrl = sourceUrl;
    this.pixelatedCanvas = null;
    this.staticLayerKey = '';
  }

  public getArtworkSourceUrl(): string | null {
    return this.artworkSourceUrl;
  }

  public setBackgroundImage(
    img: HTMLImageElement | ImageBitmap | null,
    sourceUrl: string | null
  ): void {
    this.backgroundImage = img;
    this.backgroundSourceUrl = sourceUrl;
    this.staticLayerKey = '';
  }

  public getBackgroundSourceUrl(): string | null {
    return this.backgroundSourceUrl;
  }

  private getPixelatedArtworkCanvas(img: HTMLImageElement | ImageBitmap): HTMLCanvasElement {
    if (this.pixelatedCanvas) return this.pixelatedCanvas;
    const pixelSize = 84;
    const off = document.createElement('canvas');
    off.width = pixelSize;
    off.height = pixelSize;
    const octx = off.getContext('2d');
    if (octx) {
      octx.imageSmoothingEnabled = true;
      const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
      const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
      const scale = Math.min(pixelSize / Math.max(1, iw), pixelSize / Math.max(1, ih));
      const dw = Math.round(iw * scale);
      const dh = Math.round(ih * scale);
      const dx = Math.round((pixelSize - dw) / 2);
      const dy = Math.round((pixelSize - dh) / 2);
      octx.fillStyle = '#080808';
      octx.fillRect(0, 0, pixelSize, pixelSize);
      octx.drawImage(img, dx, dy, dw, dh);
    }
    this.pixelatedCanvas = off;
    return off;
  }

  private buildStaticLayerKey(state: RenderSceneState): string {
    const { config, metadata } = state;
    return [
      config.presetId,
      config.windowTitle,
      config.backgroundColor,
      config.backgroundImageFit,
      this.backgroundSourceUrl ?? '',
      this.backgroundImage ? 'bg1' : 'bg0',
      config.windowColor,
      config.windowText,
      config.windowMutedText,
      config.titleBarColor,
      config.titleBarGradientColor,
      config.titleBarText,
      config.bevelLight,
      config.bevelHighlight,
      config.bevelShadow,
      config.bevelDark,
      config.inputBg,
      config.inputText,
      config.screenBg,
      config.screenGrid,
      config.timerColor,
      config.equalizerColor,
      config.accentColor,
      config.fontStyle,
      config.visualizationSize,
      config.eqBarCount,
      config.eqHeight,
      config.showAlbumArtwork,
      config.showPlaybackControls,
      config.showEqualizer,
      config.showDinoRunner,
      config.dinoStyle,
      config.pixelateArtwork,
      this.artworkSourceUrl ?? '',
      this.artworkImage ? 'art1' : 'art0',
      metadata?.artist ?? '',
      metadata?.title ?? '',
      metadata?.album ?? '',
      state.status,
      state.hasAudio ? 'aud1' : 'aud0',
      state.volume.toFixed(3),
      state.muted ? 'm1' : 'm0',
      state.pressedControl ?? '',
      state.activeMenu ?? '',
    ].join('|');
  }

  private ensureStaticLayer(
    state: RenderSceneState,
    layout: SceneLayout,
    fontFamily: string
  ): HTMLCanvasElement {
    const key = this.buildStaticLayerKey(state);
    if (this.staticLayerCanvas && this.staticLayerKey === key) {
      return this.staticLayerCanvas;
    }

    if (!this.staticLayerCanvas) {
      this.staticLayerCanvas = document.createElement('canvas');
      this.staticLayerCanvas.width = SCENE_WIDTH;
      this.staticLayerCanvas.height = SCENE_HEIGHT;
    }

    const sctx = this.staticLayerCanvas.getContext('2d', { alpha: false });
    if (sctx) {
      sctx.save();
      sctx.imageSmoothingEnabled = false;

      const { config } = state;

      // 1. Desktop background (color + image)
      this.drawDesktopBackground(sctx, config);

      // 2. Main Window Frame
      drawRaisedBox(sctx, layout.window, config, config.windowColor, 3);

      // 3. Title Bar (gradient, text, window buttons; spinning CD drawn per frame)
      this.drawStaticTitleBar(sctx, layout.titleBar, layout, state, fontFamily);

      // 4. Menu Bar
      this.drawMenuBar(sctx, layout.menuBar, layout.menuItems, state, fontFamily);

      // 5. Vertical Volume Control + Mute Checkbox
      if (config.showPlaybackControls) {
        this.drawVerticalVolumeControl(sctx, layout.volumeTrack, layout.muteBtn, state, fontFamily);
      }

      // 6. Square Album Artwork (uploaded artwork baked once; placeholder grid baked once)
      if (config.showAlbumArtwork) {
        this.drawStaticAlbumArtworkPanel(sctx, layout.albumArtBox, state, fontFamily);
      }

      // 7. Black LCD outer sunken box
      drawThinSunkenBox(sctx, layout.timerBox, config, config.screenBg);

      // 8. 2-Row Transport Buttons
      if (config.showPlaybackControls) {
        this.drawPlaybackControls(sctx, layout.buttons, state);
      }

      // 9. Vertical Equalizer outer box + static unlit LED grid
      this.drawStaticEqualizerGrid(sctx, layout.equalizerRect, config);

      // 10. Metadata Stack (Artist:, Title:, Description:)
      this.drawMetadataPanel(sctx, layout, state, fontFamily);

      // 11. Progress label & outer sunken track frame
      sctx.fillStyle = config.windowText;
      sctx.font = `19px ${fontFamily}`;
      sctx.textAlign = 'right';
      sctx.textBaseline = 'middle';
      sctx.fillText('Progress:', layout.progressTrack.x - 16, layout.progressTrack.y + layout.progressTrack.h / 2 + 1);
      drawSunkenBox(sctx, layout.progressTrack, config, config.bevelLight, 2);

      // 12. Dino Runner outer sunken border
      if (config.showDinoRunner) {
        drawThinSunkenBox(
          sctx,
          layout.dinoRect,
          config,
          config.dinoStyle === 'classic' ? '#F7F7F7' : config.screenBg
        );
      }

      // 13. Bottom 3-Pane Status Bar outer sunken boxes
      this.drawStaticStatusBarBoxes(sctx, layout.statusBar, config);

      sctx.restore();
    }

    this.staticLayerKey = key;
    return this.staticLayerCanvas;
  }

  public renderFrame(ctx: CanvasRenderingContext2D, state: RenderSceneState): void {
    const { config, currentTime, duration, animTime } = state;
    const layout = computeSceneLayout(config);
    const fontFamily = getFontFamily(config);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (state.isMinimized) {
      this.drawDesktopBackground(ctx, config);
      this.drawMinimizedTaskbar(ctx, state, fontFamily);
      ctx.restore();
      return;
    }

    // Blit pre-rendered static desktop + window chrome + artwork + static text in one GPU call
    const staticLayer = this.ensureStaticLayer(state, layout, fontFamily);
    ctx.drawImage(staticLayer, 0, 0);

    // Dynamic 1: Spinning Title Bar CD icon
    const cdAngle = state.status === 'playing' ? animTime * 2.4 : 0;
    drawPixelCdIcon(ctx, layout.titleBar.x + 10, layout.titleBar.y + 7, 32, cdAngle);

    // Dynamic 2: Spinning Default CD inside Artwork box when no custom image is set
    if (config.showAlbumArtwork && !this.artworkImage) {
      const innerArt: Rect = {
        x: layout.albumArtBox.x + 2,
        y: layout.albumArtBox.y + 2,
        w: Math.max(0, layout.albumArtBox.w - 4),
        h: Math.max(0, layout.albumArtBox.h - 4),
      };
      const discSize = Math.round(innerArt.w * 0.66);
      const discX = innerArt.x + Math.round((innerArt.w - discSize) / 2);
      const discY = innerArt.y + Math.round((innerArt.h - discSize) / 2) - 10;
      const angle =
        state.status === 'playing'
          ? animTime * 1.9
          : state.status === 'paused'
            ? currentTime * 1.9
            : 0;
      drawPixelCdIcon(ctx, discX, discY, discSize, angle);
    }

    // Dynamic 3: Black LCD Screen contents (Waveform + Timer + TRK + REC)
    this.drawLcdDisplayContents(
      ctx,
      layout.timerBox,
      layout.waveformRect,
      layout.recIndicator,
      state,
      fontFamily
    );

    // Dynamic 4: Compact Banner if transport controls are hidden
    if (!config.showPlaybackControls) {
      this.drawCompactPlaybackBanner(ctx, layout.transportBar, state, fontFamily);
    }

    // Dynamic 5: Vertical Equalizer active LED blocks + peak caps
    if (config.showEqualizer) {
      this.drawDynamicEqualizerBars(ctx, layout.equalizerRect, state);
    }

    // Dynamic 6: Progress Bar fill + thumb
    this.drawDynamicProgressBar(ctx, layout.progressTrack, currentTime, duration, config);

    // Dynamic 7: Dino Runner animation strip
    if (config.showDinoRunner) {
      const dinoInner: Rect = {
        x: layout.dinoRect.x + 2,
        y: layout.dinoRect.y + 2,
        w: Math.max(0, layout.dinoRect.w - 4),
        h: Math.max(0, layout.dinoRect.h - 4),
      };
      drawDinoRunner(ctx, dinoInner, animTime, state.status, config, fontFamily);
    }

    // Dynamic 8: Bottom 3-Pane Status Bar timestamps
    this.drawStatusBarText(ctx, layout.statusBar, currentTime, duration, state.hasAudio, config, fontFamily);

    ctx.restore();
  }

  private drawDesktopBackground(ctx: CanvasRenderingContext2D, config: VisualConfig): void {
    ctx.fillStyle = config.backgroundColor;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    if (!this.backgroundImage) return;

    const img = this.backgroundImage;
    const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
    const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
    if (iw <= 0 || ih <= 0) return;

    ctx.save();
    ctx.imageSmoothingEnabled = true;

    if (config.backgroundImageFit === 'stretch') {
      ctx.drawImage(img, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    } else if (config.backgroundImageFit === 'tile') {
      const pattern = ctx.createPattern(img, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
      }
    } else {
      const scale =
        config.backgroundImageFit === 'contain'
          ? Math.min(SCENE_WIDTH / iw, SCENE_HEIGHT / ih)
          : Math.max(SCENE_WIDTH / iw, SCENE_HEIGHT / ih);
      const dw = Math.round(iw * scale);
      const dh = Math.round(ih * scale);
      const dx = Math.round((SCENE_WIDTH - dw) / 2);
      const dy = Math.round((SCENE_HEIGHT - dh) / 2);
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }

  private drawMinimizedTaskbar(
    ctx: CanvasRenderingContext2D,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config } = state;
    const bar: Rect = { x: 0, y: SCENE_HEIGHT - 64, w: SCENE_WIDTH, h: 64 };
    drawRaisedBox(ctx, bar, config, config.windowColor, 2);

    const startBtn: Rect = { x: 12, y: SCENE_HEIGHT - 54, w: 140, h: 44 };
    drawRaisedBox(ctx, startBtn, config, config.windowColor, 2);
    drawPixelCdIcon(ctx, startBtn.x + 10, startBtn.y + 8, 28, state.status === 'playing' ? state.animTime * 2 : 0);
    ctx.fillStyle = config.windowText;
    ctx.font = `bold 20px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Start', startBtn.x + 48, startBtn.y + 22);

    const taskBtn: Rect = { x: 168, y: SCENE_HEIGHT - 54, w: 420, h: 44 };
    drawSunkenBox(ctx, taskBtn, config, config.bevelLight, 2);
    drawPixelCdIcon(ctx, taskBtn.x + 10, taskBtn.y + 8, 28, state.status === 'playing' ? state.animTime * 2 : 0);
    ctx.fillStyle = config.windowText;
    ctx.fillText(truncateText(ctx, config.windowTitle, 350), taskBtn.x + 48, taskBtn.y + 22);
  }

  private drawStaticTitleBar(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    layout: SceneLayout,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config } = state;
    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y);
    grad.addColorStop(0, config.titleBarColor);
    grad.addColorStop(1, config.titleBarGradientColor);
    ctx.fillStyle = grad;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    ctx.fillStyle = config.titleBarText;
    ctx.font = `bold 22px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const maxTitleW = layout.minBtn.x - (rect.x + 56) - 16;
    ctx.fillText(
      truncateText(ctx, config.windowTitle, maxTitleW),
      rect.x + 52,
      rect.y + rect.h / 2 + 1
    );

    const drawWinBtn = (btnRect: Rect, kind: 'min' | 'max' | 'close') => {
      const pressed = state.pressedControl === kind;
      if (pressed) {
        drawSunkenBox(ctx, btnRect, config, config.windowColor, 2);
      } else {
        drawRaisedBox(ctx, btnRect, config, config.windowColor, 2);
      }
      drawWindowControlGlyph(ctx, kind, btnRect, config.windowText, pressed ? 2 : 0);
    };

    drawWinBtn(layout.minBtn, 'min');
    drawWinBtn(layout.maxBtn, 'max');
    drawWinBtn(layout.closeBtn, 'close');
  }

  private drawMenuBar(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    items: SceneLayout['menuItems'],
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config, activeMenu } = state;
    ctx.fillStyle = config.windowColor;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    const entries: { id: MenuId; label: string; rect: Rect }[] = [
      { id: 'disc', label: 'Disc', rect: items.disc },
      { id: 'view', label: 'View', rect: items.view },
      { id: 'options', label: 'Options', rect: items.options },
      { id: 'help', label: 'Help', rect: items.help },
    ];

    ctx.font = `21px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (const item of entries) {
      const isOpen = activeMenu === item.id;
      if (isOpen) {
        ctx.fillStyle = config.accentColor;
        ctx.fillRect(item.rect.x, item.rect.y, item.rect.w, item.rect.h);
        ctx.fillStyle = '#FFFFFF';
      } else {
        ctx.fillStyle = config.windowText;
      }
      const textX = item.rect.x + 10;
      const textY = item.rect.y + item.rect.h / 2;
      ctx.fillText(item.label, textX, textY);

      const firstW = ctx.measureText(item.label[0]).width;
      ctx.fillRect(textX, textY + 10, Math.max(8, Math.round(firstW)), 2);
    }
  }

  private drawVerticalVolumeControl(
    ctx: CanvasRenderingContext2D,
    trackRect: Rect,
    muteRect: Rect,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config, volume, muted, pressedControl } = state;
    const centerX = Math.round(trackRect.x + trackRect.w / 2);
    const grooveW = 8;
    const grooveRect: Rect = {
      x: centerX - Math.round(grooveW / 2),
      y: trackRect.y,
      w: grooveW,
      h: trackRect.h,
    };

    const tickCount = 7;
    ctx.fillStyle = config.windowText;
    for (let i = 0; i < tickCount; i++) {
      const ty = Math.round(trackRect.y + 8 + (i / (tickCount - 1)) * (trackRect.h - 16));
      ctx.fillRect(centerX - 30, ty, 12, 3);
      ctx.fillRect(centerX + 18, ty, 12, 3);
    }

    drawSunkenBox(ctx, grooveRect, config, config.bevelLight, 2);

    const effectiveVol = muted ? 0 : volume;
    const thumbW = 46;
    const thumbH = 22;
    const travel = Math.max(0, trackRect.h - thumbH);
    const thumbY = Math.round(trackRect.y + (1 - effectiveVol) * travel);
    drawRaisedBox(
      ctx,
      { x: centerX - Math.round(thumbW / 2), y: thumbY, w: thumbW, h: thumbH },
      config,
      config.windowColor,
      2
    );

    const boxSize = 28;
    const boxRect: Rect = {
      x: muteRect.x,
      y: muteRect.y + Math.round((muteRect.h - boxSize) / 2),
      w: boxSize,
      h: boxSize,
    };
    const isPressed = pressedControl === 'mute';
    drawSunkenBox(ctx, boxRect, config, isPressed ? config.bevelLight : '#FFFFFF', 2);

    if (muted) {
      drawCheckboxCheckmark(ctx, boxRect.x + 2, boxRect.y + 2, boxSize - 4, '#000000');
    }

    ctx.fillStyle = config.windowText;
    ctx.font = `21px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelX = boxRect.x + boxSize + 14;
    const labelY = muteRect.y + Math.round(muteRect.h / 2) + 1;
    ctx.fillText('Mute', labelX, labelY);
    const mW = ctx.measureText('M').width;
    ctx.fillRect(labelX, labelY + 10, Math.max(10, Math.round(mW)), 2);
  }

  private drawStaticAlbumArtworkPanel(
    ctx: CanvasRenderingContext2D,
    artRect: Rect,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config } = state;
    drawThinSunkenBox(ctx, artRect, config, '#0A0C0E');

    const innerArt: Rect = {
      x: artRect.x + 2,
      y: artRect.y + 2,
      w: Math.max(0, artRect.w - 4),
      h: Math.max(0, artRect.h - 4),
    };

    if (this.artworkImage) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerArt.x, innerArt.y, innerArt.w, innerArt.h);
      ctx.clip();

      ctx.fillStyle = '#080808';
      ctx.fillRect(innerArt.x, innerArt.y, innerArt.w, innerArt.h);

      if (config.pixelateArtwork) {
        const pix = this.getPixelatedArtworkCanvas(this.artworkImage);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(pix, innerArt.x, innerArt.y, innerArt.w, innerArt.h);
      } else {
        const iw =
          'naturalWidth' in this.artworkImage
            ? this.artworkImage.naturalWidth
            : this.artworkImage.width;
        const ih =
          'naturalHeight' in this.artworkImage
            ? this.artworkImage.naturalHeight
            : this.artworkImage.height;
        const scale = Math.min(innerArt.w / Math.max(1, iw), innerArt.h / Math.max(1, ih));
        const dw = Math.round(iw * scale);
        const dh = Math.round(ih * scale);
        const dx = innerArt.x + Math.round((innerArt.w - dw) / 2);
        const dy = innerArt.y + Math.round((innerArt.h - dh) / 2);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.artworkImage, dx, dy, dw, dh);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = config.screenBg;
      ctx.fillRect(innerArt.x, innerArt.y, innerArt.w, innerArt.h);

      ctx.fillStyle = config.screenGrid;
      for (let gx = innerArt.x; gx < innerArt.x + innerArt.w; gx += 16) {
        ctx.fillRect(gx, innerArt.y, 1, innerArt.h);
      }
      for (let gy = innerArt.y; gy < innerArt.y + innerArt.h; gy += 16) {
        ctx.fillRect(innerArt.x, gy, innerArt.w, 1);
      }

      ctx.fillStyle = config.timerColor;
      ctx.font = `bold 16px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('LIFE AH VISUALIZER // AUDIO CD', innerArt.x + innerArt.w / 2, innerArt.y + innerArt.h - 10);
    }
  }

  private drawLcdDisplayContents(
    ctx: CanvasRenderingContext2D,
    lcdRect: Rect,
    waveRect: Rect,
    recRect: Rect,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config, status, currentTime, animTime, hasAudio } = state;

    // Clear interior of LCD without redrawing outer border
    ctx.fillStyle = config.screenBg;
    ctx.fillRect(lcdRect.x + 2, lcdRect.y + 2, lcdRect.w - 4, lcdRect.h - 4);

    if (config.showWaveform && waveRect.w > 8) {
      this.drawHorizontalWaveform(ctx, waveRect, state);
    }

    const elapsedText = formatTime(currentTime);
    const digitW = 40;
    const digitH = 66;
    const totalW = measureLcdTimeWidth(elapsedText, digitW);
    const timerX = lcdRect.x + Math.round((lcdRect.w - totalW) / 2);
    const timerY = lcdRect.y + Math.round((lcdRect.h - digitH) / 2);

    drawLcdTimeString(ctx, elapsedText, timerX + 2, timerY + 2, digitW, digitH, '#000000');
    drawLcdTimeString(ctx, elapsedText, timerX, timerY, digitW, digitH, config.timerColor);

    const spinAngle =
      status === 'playing' ? animTime * 2.8 : status === 'paused' ? currentTime * 2.8 : 0;
    drawPixelCdIcon(ctx, lcdRect.x + 12, lcdRect.y + 10, 22, spinAngle);

    ctx.fillStyle = config.timerColor;
    ctx.globalAlpha = 0.85;
    ctx.font = `16px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const trkLabel = !hasAudio
      ? 'NO DISC'
      : status === 'playing'
        ? 'TRK 01'
        : status === 'paused'
          ? 'PAUSE'
          : 'STOP';
    ctx.fillText(trkLabel, lcdRect.x + 42, lcdRect.y + 22);
    ctx.globalAlpha = 1;

    if (config.showRecIndicator) {
      const blinkOn = status === 'playing' ? Math.floor(animTime * 2) % 2 === 0 : false;
      const dotX = recRect.x + 16;
      const dotY = recRect.y + recRect.h / 2;

      ctx.beginPath();
      ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
      if (status === 'playing') {
        ctx.fillStyle = blinkOn ? config.recColor : '#4D0C0C';
      } else if (status === 'paused') {
        ctx.fillStyle = '#D98218';
      } else {
        ctx.fillStyle = '#331111';
      }
      ctx.fill();

      ctx.font = `bold 16px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (status === 'playing') {
        ctx.fillStyle = blinkOn ? config.recColor : '#882222';
        ctx.fillText('REC', recRect.x + 30, dotY + 1);
      } else if (status === 'paused') {
        ctx.fillStyle = '#FFAA33';
        ctx.fillText('PAUSED', recRect.x + 28, dotY + 1);
      } else {
        ctx.fillStyle = '#664444';
        ctx.fillText('STBY', recRect.x + 30, dotY + 1);
      }
    }
  }

  private drawHorizontalWaveform(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    state: RenderSceneState
  ): void {
    const { config, analysis, status } = state;
    const midY = rect.y + Math.round(rect.h / 2);

    const samples = analysis.timeDomain;
    const stepX = 3;
    const numPoints = Math.floor(rect.w / stepX);
    const maxAmp = rect.h * 0.44 * config.waveformHeight * config.visualizationIntensity;

    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();

    ctx.strokeStyle = config.waveformColor;
    ctx.lineWidth = Math.max(1, config.waveformThickness);
    ctx.lineJoin = 'miter';
    ctx.beginPath();

    for (let i = 0; i <= numPoints; i++) {
      const sampleIdx = Math.min(
        samples.length - 1,
        Math.floor((i / Math.max(1, numPoints)) * samples.length)
      );
      const rawNorm = status === 'stopped' ? 0 : (samples[sampleIdx] - 128) / 128;
      const px = rect.x + i * stepX;
      const py = Math.round((midY + rawNorm * maxAmp) / 2) * 2;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  private getEqualizerMetrics(rect: Rect, config: VisualConfig) {
    const pad = 8;
    const inner: Rect = {
      x: rect.x + pad,
      y: rect.y + pad,
      w: Math.max(8, rect.w - pad * 2),
      h: Math.max(8, rect.h - pad * 2),
    };
    const barCount = Math.max(6, Math.min(48, Math.round(config.eqBarCount)));
    const gap = barCount > 24 ? 2 : 3;
    const barW = Math.max(2, Math.floor((inner.w - gap * (barCount - 1)) / barCount));
    const usedW = barCount * barW + (barCount - 1) * gap;
    const startX = inner.x + Math.round((inner.w - usedW) / 2);

    const blockH = 6;
    const blockGap = 3;
    const stepBlock = blockH + blockGap;
    const maxUsableH = Math.max(stepBlock, Math.round(inner.h * Math.min(1.0, config.eqHeight)));
    const maxBlocks = Math.max(2, Math.floor(maxUsableH / stepBlock));

    return { inner, barCount, gap, barW, startX, blockH, blockGap, stepBlock, maxBlocks };
  }

  private drawStaticEqualizerGrid(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    config: VisualConfig
  ): void {
    if (!config.showEqualizer) {
      drawThinSunkenBox(ctx, rect, config, config.bevelShadow);
      return;
    }

    drawThinSunkenBox(ctx, rect, config, config.screenBg);
    const { inner, barCount, gap, barW, startX, blockH, blockGap, stepBlock, maxBlocks } =
      this.getEqualizerMetrics(rect, config);

    ctx.fillStyle = config.screenGrid;
    for (let b = 0; b < barCount; b++) {
      const bx = startX + b * (barW + gap);
      for (let s = 0; s < maxBlocks; s++) {
        const by = inner.y + inner.h - (s + 1) * stepBlock + blockGap;
        if (by >= inner.y) {
          ctx.fillRect(bx, by, barW, blockH);
        }
      }
    }
  }

  private drawDynamicEqualizerBars(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    state: RenderSceneState
  ): void {
    const { config, analysis, status, currentTime } = state;
    const { inner, barCount, gap, barW, startX, blockH, blockGap, stepBlock, maxBlocks } =
      this.getEqualizerMetrics(rect, config);

    if (status === 'stopped') {
      this.eqPeaks.fill(0);
      this.lastAnalysisTime = -1;
      return;
    } else if (currentTime + 0.25 < this.lastAnalysisTime) {
      this.eqPeaks.fill(0);
    }

    const shouldUpdatePeaks = status === 'playing';
    if (shouldUpdatePeaks) {
      this.lastAnalysisTime = currentTime;
    }

    const freq = analysis.frequency;
    const minBin = 1;
    const maxBin = Math.min(freq.length - 1, 380);

    for (let b = 0; b < barCount; b++) {
      const t0 = b / barCount;
      const t1 = (b + 1) / barCount;
      const bStart = Math.floor(minBin * Math.pow(maxBin / minBin, t0));
      const bEnd = Math.max(bStart + 1, Math.floor(minBin * Math.pow(maxBin / minBin, t1)));

      let peakVal = 0;
      let sumVal = 0;
      for (let k = bStart; k < bEnd && k < freq.length; k++) {
        const v = freq[k];
        if (v > peakVal) peakVal = v;
        sumVal += v;
      }
      const avgVal = sumVal / Math.max(1, bEnd - bStart);
      const combined = (peakVal * 0.65 + avgVal * 0.35) / 255;

      const scaledLevel = Math.min(1, combined * config.visualizationIntensity * config.eqHeight);
      const litBlocks = Math.round(scaledLevel * maxBlocks);

      if (shouldUpdatePeaks) {
        if (litBlocks >= this.eqPeaks[b]) {
          this.eqPeaks[b] = litBlocks;
        } else {
          this.eqPeaks[b] = Math.max(0, this.eqPeaks[b] - 0.35);
        }
      }

      const bx = startX + b * (barW + gap);

      ctx.fillStyle = config.equalizerColor;
      for (let s = 0; s < litBlocks; s++) {
        const by = inner.y + inner.h - (s + 1) * stepBlock + blockGap;
        if (by >= inner.y) {
          ctx.fillRect(bx, by, barW, blockH);
        }
      }

      const peakSlot = Math.min(maxBlocks - 1, Math.floor(this.eqPeaks[b]));
      if (peakSlot > 0) {
        const py = inner.y + inner.h - (peakSlot + 1) * stepBlock + blockGap;
        if (py >= inner.y) {
          ctx.fillStyle = config.equalizerPeakColor;
          ctx.fillRect(bx, py, barW, blockH);
        }
      }
    }
  }

  private drawPlaybackControls(
    ctx: CanvasRenderingContext2D,
    buttons: SceneLayout['buttons'],
    state: RenderSceneState
  ): void {
    const { config, status, pressedControl, hasAudio } = state;

    const defs: {
      key: keyof typeof buttons;
      active: boolean;
      disabledLook: boolean;
      rect: Rect;
    }[] = [
      { key: 'play', active: status === 'playing', disabledLook: !hasAudio, rect: buttons.play },
      { key: 'pause', active: status === 'paused', disabledLook: !hasAudio, rect: buttons.pause },
      { key: 'stop', active: status === 'stopped' && hasAudio, disabledLook: !hasAudio, rect: buttons.stop },
      { key: 'prev', active: false, disabledLook: !hasAudio, rect: buttons.prev },
      { key: 'rew', active: false, disabledLook: !hasAudio, rect: buttons.rew },
      { key: 'fwd', active: false, disabledLook: !hasAudio, rect: buttons.fwd },
      { key: 'next', active: false, disabledLook: !hasAudio, rect: buttons.next },
      { key: 'eject', active: false, disabledLook: false, rect: buttons.eject },
    ];

    for (const btn of defs) {
      const isPressed = pressedControl === btn.key || btn.active;
      if (isPressed) {
        drawSunkenBox(ctx, btn.rect, config, config.bevelLight, 2);
      } else {
        drawRaisedBox(ctx, btn.rect, config, config.windowColor, 2);
      }

      const off = isPressed ? 2 : 0;
      if (btn.disabledLook) {
        drawTransportGlyph(ctx, btn.key, btn.rect, config.bevelHighlight, off + 1, off + 1);
        drawTransportGlyph(ctx, btn.key, btn.rect, config.bevelShadow, off, off);
      } else {
        const glyphColor =
          btn.key === 'play' && status === 'playing' ? config.accentColor : config.windowText;
        drawTransportGlyph(ctx, btn.key, btn.rect, glyphColor, off, off);
      }
    }
  }

  private drawCompactPlaybackBanner(
    ctx: CanvasRenderingContext2D,
    transportRect: Rect,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    drawSunkenBox(ctx, transportRect, state.config, state.config.bevelLight, 2);
    ctx.fillStyle = state.config.windowMutedText;
    ctx.font = `bold 20px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = state.hasAudio
      ? `${state.metadata?.title || 'AUDIO DECK'} — ${formatTime(state.currentTime)} / ${formatTime(state.duration)}`
      : 'LIFE AH VISUALIZER // RETRO AUDIO VISUALIZER';
    ctx.fillText(
      truncateText(ctx, label, transportRect.w - 30),
      transportRect.x + transportRect.w / 2,
      transportRect.y + transportRect.h / 2
    );
  }

  private drawMetadataPanel(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    state: RenderSceneState,
    fontFamily: string
  ): void {
    const { config, metadata } = state;

    const rows: { label: string; value: string; rect: Rect }[] = [
      {
        label: 'Artist:',
        value: metadata?.artist || 'No Audio Loaded',
        rect: layout.artistField,
      },
      {
        label: 'Title:',
        value: metadata?.title || 'Click Eject or Disc -> Open Audio File',
        rect: layout.titleField,
      },
      {
        label: 'Description:',
        value: metadata?.album || 'Life Ah Visualizer — Classic Windows 95 CD Player',
        rect: layout.albumField,
      },
    ];

    for (const row of rows) {
      ctx.fillStyle = config.windowText;
      ctx.font = `21px ${fontFamily}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.label, row.rect.x - 16, row.rect.y + row.rect.h / 2 + 1);

      drawSunkenBox(ctx, row.rect, config, config.inputBg, 2);
      ctx.fillStyle = config.inputText;
      ctx.font = `21px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.fillText(
        truncateText(ctx, row.value, row.rect.w - 24),
        row.rect.x + 12,
        row.rect.y + row.rect.h / 2 + 1
      );
    }
  }

  private drawDynamicProgressBar(
    ctx: CanvasRenderingContext2D,
    trackRect: Rect,
    currentTime: number,
    duration: number,
    config: VisualConfig
  ): void {
    const ratio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
    const innerW = Math.max(0, trackRect.w - 8);
    const fillW = Math.round(innerW * ratio);

    if (fillW > 0) {
      ctx.fillStyle = config.accentColor;
      ctx.fillRect(trackRect.x + 4, trackRect.y + 4, fillW, trackRect.h - 8);
    }

    const thumbW = 18;
    const thumbH = trackRect.h + 10;
    const thumbX = trackRect.x + 4 + Math.max(0, Math.min(innerW - thumbW, fillW - thumbW / 2));
    const thumbY = trackRect.y - 5;
    drawRaisedBox(ctx, { x: thumbX, y: thumbY, w: thumbW, h: thumbH }, config, config.windowColor, 2);
  }

  private getStatusBarPanes(rect: Rect) {
    const gap = 8;
    const paneW = Math.floor((rect.w - gap * 2) / 3);
    const pane1: Rect = { x: rect.x, y: rect.y, w: paneW, h: rect.h };
    const pane2: Rect = { x: rect.x + paneW + gap, y: rect.y, w: paneW, h: rect.h };
    const pane3: Rect = {
      x: rect.x + (paneW + gap) * 2,
      y: rect.y,
      w: rect.w - (paneW + gap) * 2,
      h: rect.h,
    };
    return { pane1, pane2, pane3 };
  }

  private drawStaticStatusBarBoxes(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    config: VisualConfig
  ): void {
    const { pane1, pane2, pane3 } = this.getStatusBarPanes(rect);
    drawThinSunkenBox(ctx, pane1, config, config.windowColor);
    drawThinSunkenBox(ctx, pane2, config, config.windowColor);
    drawThinSunkenBox(ctx, pane3, config, config.windowColor);
  }

  private drawStatusBarText(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    currentTime: number,
    duration: number,
    hasAudio: boolean,
    config: VisualConfig,
    fontFamily: string
  ): void {
    const { pane1, pane2, pane3 } = this.getStatusBarPanes(rect);
    const remaining = Math.max(0, duration - currentTime);

    ctx.fillStyle = config.windowText;
    ctx.font = `20px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    ctx.fillText(
      `Length: ${formatTimeWithHoursIfNeeded(duration)} m:s`,
      pane1.x + 12,
      pane1.y + pane1.h / 2 + 1
    );
    ctx.fillText(
      `Track: ${formatTimeWithHoursIfNeeded(currentTime)} m:s`,
      pane2.x + 12,
      pane2.y + pane2.h / 2 + 1
    );
    ctx.fillText(
      hasAudio ? `Remaining: -${formatTimeWithHoursIfNeeded(remaining)} m:s` : 'Remaining: -00:00 m:s',
      pane3.x + 12,
      pane3.y + pane3.h / 2 + 1
    );
  }
}

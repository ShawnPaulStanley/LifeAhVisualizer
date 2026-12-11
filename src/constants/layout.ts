import type { VisualConfig } from '../types/station';

export const SCENE_WIDTH = 1920;
export const SCENE_HEIGHT = 1080;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneLayout {
  window: Rect;
  titleBar: Rect;
  minBtn: Rect;
  maxBtn: Rect;
  closeBtn: Rect;
  menuBar: Rect;
  menuItems: {
    disc: Rect;
    view: Rect;
    options: Rect;
    help: Rect;
  };
  volumeGroup: Rect;
  volumeTrack: Rect;
  muteBtn: Rect;
  albumArtBox: Rect;
  albumArtImage: Rect;
  timerBox: Rect;
  recIndicator: Rect;
  waveformRect: Rect;
  equalizerRect: Rect;
  transportBar: Rect;
  buttons: {
    play: Rect;
    pause: Rect;
    stop: Rect;
    prev: Rect;
    rew: Rect;
    fwd: Rect;
    next: Rect;
    eject: Rect;
  };
  metadataGroup: Rect;
  artistField: Rect;
  titleField: Rect;
  albumField: Rect;
  progressBar: Rect;
  progressTrack: Rect;
  dinoRect: Rect;
  statusBar: Rect;
}

export function computeSceneLayout(config: VisualConfig): SceneLayout {
  const winW = 1520;
  const winH = 870;
  const winX = Math.round((SCENE_WIDTH - winW) / 2);
  const winY = Math.round((SCENE_HEIGHT - winH) / 2);

  const titleBar: Rect = { x: winX + 6, y: winY + 6, w: winW - 12, h: 46 };
  const btnW = 36;
  const btnH = 32;
  const btnY = titleBar.y + 7;
  const closeBtn: Rect = { x: titleBar.x + titleBar.w - btnW - 6, y: btnY, w: btnW, h: btnH };
  const maxBtn: Rect = { x: closeBtn.x - btnW - 4, y: btnY, w: btnW, h: btnH };
  const minBtn: Rect = { x: maxBtn.x - btnW - 2, y: btnY, w: btnW, h: btnH };

  const menuBar: Rect = { x: winX + 6, y: titleBar.y + titleBar.h + 2, w: winW - 12, h: 42 };
  const menuItems = {
    disc: { x: menuBar.x + 12, y: menuBar.y + 5, w: 72, h: 32 },
    view: { x: menuBar.x + 92, y: menuBar.y + 5, w: 74, h: 32 },
    options: { x: menuBar.x + 174, y: menuBar.y + 5, w: 102, h: 32 },
    help: { x: menuBar.x + 284, y: menuBar.y + 5, w: 74, h: 32 },
  };

  const topY = menuBar.y + menuBar.h + 16;
  const upperH = Math.max(296, Math.min(365, Math.round(326 + (config.visualizationSize - 1) * 65)));

  const volColX = winX + 26;
  const volColW = 216;
  const volumeGroup: Rect = { x: volColX, y: topY, w: volColW, h: upperH };
  const volumeTrack: Rect = {
    x: volColX + Math.round(volColW / 2) - 24,
    y: topY + 14,
    w: 48,
    h: upperH - 80,
  };
  const muteBtn: Rect = {
    x: volColX + 46,
    y: topY + upperH - 46,
    w: 132,
    h: 38,
  };

  const artSize = config.showAlbumArtwork ? upperH - 6 : 0;
  const artX = volColX + volColW + 10;
  const albumArtBox: Rect = {
    x: artX,
    y: topY,
    w: artSize,
    h: artSize,
  };
  const albumArtImage: Rect = { ...albumArtBox };

  const eqColW = 216;
  const eqColX = winX + winW - 28 - eqColW;
  const equalizerRect: Rect = {
    x: eqColX,
    y: topY,
    w: eqColW,
    h: upperH,
  };

  const col3X = config.showAlbumArtwork ? artX + artSize + 24 : artX;
  const col3W = eqColX - 24 - col3X;

  const lcdH = Math.round(upperH * 0.47);
  const timerBox: Rect = {
    x: col3X,
    y: topY,
    w: col3W,
    h: lcdH,
  };
  const waveformRect: Rect = {
    x: timerBox.x + 4,
    y: timerBox.y + 4,
    w: timerBox.w - 8,
    h: timerBox.h - 8,
  };
  const recIndicator: Rect = {
    x: timerBox.x + timerBox.w - 114,
    y: timerBox.y + 8,
    w: 104,
    h: 26,
  };

  const rowGap = 10;
  const btnAreaTop = timerBox.y + timerBox.h + 12;
  const btnAreaH = upperH - lcdH - 12;
  const rowH = Math.floor((btnAreaH - rowGap) / 2);
  const row1Y = btnAreaTop;
  const row2Y = btnAreaTop + rowH + rowGap;

  const r1Gap = 8;
  const playW = Math.round((col3W - r1Gap * 2) * 0.56);
  const pauseW = Math.floor((col3W - playW - r1Gap * 2) / 2);
  const stopW = col3W - playW - pauseW - r1Gap * 2;

  const r2Gap = 8;
  const r2BtnW = Math.floor((col3W - r2Gap * 4) / 5);
  const r2Extra = col3W - (r2BtnW * 5 + r2Gap * 4);

  const buttons = {
    play: { x: col3X, y: row1Y, w: playW, h: rowH },
    pause: { x: col3X + playW + r1Gap, y: row1Y, w: pauseW, h: rowH },
    stop: { x: col3X + playW + pauseW + r1Gap * 2, y: row1Y, w: stopW, h: rowH },
    prev: { x: col3X, y: row2Y, w: r2BtnW, h: rowH },
    rew: { x: col3X + (r2BtnW + r2Gap) * 1, y: row2Y, w: r2BtnW, h: rowH },
    fwd: { x: col3X + (r2BtnW + r2Gap) * 2, y: row2Y, w: r2BtnW, h: rowH },
    next: { x: col3X + (r2BtnW + r2Gap) * 3, y: row2Y, w: r2BtnW, h: rowH },
    eject: { x: col3X + (r2BtnW + r2Gap) * 4, y: row2Y, w: r2BtnW + r2Extra, h: rowH },
  };

  const transportBar: Rect = {
    x: col3X,
    y: btnAreaTop,
    w: col3W,
    h: btnAreaH,
  };

  const metaY = topY + upperH + 18;
  const fieldX = winX + 224;
  const fieldW = winW - 252;
  const fieldH = 42;
  const fieldGap = 10;

  const artistField: Rect = { x: fieldX, y: metaY, w: fieldW, h: fieldH };
  const titleField: Rect = { x: fieldX, y: metaY + (fieldH + fieldGap), w: fieldW, h: fieldH };
  const albumField: Rect = { x: fieldX, y: metaY + (fieldH + fieldGap) * 2, w: fieldW, h: fieldH };
  const metadataGroup: Rect = {
    x: winX + 18,
    y: metaY - 4,
    w: winW - 36,
    h: fieldH * 3 + fieldGap * 2 + 8,
  };

  const progressY = albumField.y + albumField.h + 12;
  const progressBar: Rect = { x: winX + 18, y: progressY, w: winW - 36, h: 28 };
  const progressTrack: Rect = { x: fieldX, y: progressY + 5, w: fieldW, h: 16 };

  const statusBar: Rect = {
    x: winX + 16,
    y: winY + winH - 54,
    w: winW - 32,
    h: 42,
  };

  const dinoTop = progressBar.y + progressBar.h + 10;
  const dinoH = Math.max(96, statusBar.y - 12 - dinoTop);
  const dinoRect: Rect = {
    x: winX + 18,
    y: dinoTop,
    w: winW - 36,
    h: dinoH,
  };

  return {
    window: { x: winX, y: winY, w: winW, h: winH },
    titleBar,
    minBtn,
    maxBtn,
    closeBtn,
    menuBar,
    menuItems,
    volumeGroup,
    volumeTrack,
    muteBtn,
    albumArtBox,
    albumArtImage,
    timerBox,
    recIndicator,
    waveformRect,
    equalizerRect,
    transportBar,
    buttons,
    metadataGroup,
    artistField,
    titleField,
    albumField,
    progressBar,
    progressTrack,
    dinoRect,
    statusBar,
  };
}

import type { Rect } from '../constants/layout';
import type { PlaybackStatus, VisualConfig } from '../types/station';

const DINO_SPRITE_BASE = [
  '..........########..',
  '.........##########.',
  '.........##.#######.',
  '.........##########.',
  '.........##########.',
  '.........#####......',
  '.........########...',
  '#.......######......',
  '#......########.....',
  '##....###########...',
  '###..###########.#..',
  '################....',
  '.###############....',
  '..#############.....',
  '...###########......',
  '....#########.......',
  '.....#######........',
];

const DINO_LEGS_IDLE = [
  '.....##...##........',
  '.....##...##........',
  '.....###..###.......',
];

const DINO_LEGS_RUN_A = [
  '.....##....###......',
  '.....##.............',
  '.....###............',
];

const DINO_LEGS_RUN_B = [
  '......###..##.......',
  '...........##.......',
  '...........###......',
];

const CACTUS_SINGLE = [
  '...##...',
  '...##...',
  '#..##..#',
  '#..##..#',
  '#..##..#',
  '####...#',
  '...#####',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
  '...##...',
];

const CACTUS_CLUSTER = [
  '..##......##..',
  '..##..#...##..',
  '#.##..#.#.##.#',
  '#.##..#.#.##.#',
  '####..###.####',
  '..##...##.##..',
  '..##...##.##..',
  '..##...##.##..',
  '..##...##.##..',
  '..##...##.##..',
  '..##...##.##..',
];

const CLOUD_SPRITE = [
  '.......#####............',
  '.....#########..........',
  '..###############.......',
  '.###################....',
  '#######################.',
];

type SpriteCanvas = HTMLCanvasElement | OffscreenCanvas;

function createOffscreenSprite(
  rows: string[],
  scale: number,
  color: string,
  eyeCutout?: { row: number; col: number }
): SpriteCanvas {
  const cols = rows[0]?.length ?? 1;
  const w = cols * scale;
  const h = rows.length * scale;
  const c =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (ctx) {
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let col = 0; col < row.length; col++) {
        if (row[col] === '#') {
          if (eyeCutout && r === eyeCutout.row && col === eyeCutout.col) continue;
          ctx.fillRect(col * scale, r * scale, scale, scale);
        }
      }
    }
  }
  return c;
}

interface CachedSprites {
  key: string;
  dinoIdle: SpriteCanvas;
  dinoRunA: SpriteCanvas;
  dinoRunB: SpriteCanvas;
  cactusSingle: SpriteCanvas;
  cactusCluster: SpriteCanvas;
  cloud: SpriteCanvas;
}

let cachedSprites: CachedSprites | null = null;

function getSprites(px: number, fg: string, cloudColor: string): CachedSprites {
  const key = `${px}|${fg}|${cloudColor}`;
  if (cachedSprites && cachedSprites.key === key) {
    return cachedSprites;
  }
  const eye = { row: 2, col: 12 };
  cachedSprites = {
    key,
    dinoIdle: createOffscreenSprite([...DINO_SPRITE_BASE, ...DINO_LEGS_IDLE], px, fg, eye),
    dinoRunA: createOffscreenSprite([...DINO_SPRITE_BASE, ...DINO_LEGS_RUN_A], px, fg, eye),
    dinoRunB: createOffscreenSprite([...DINO_SPRITE_BASE, ...DINO_LEGS_RUN_B], px, fg, eye),
    cactusSingle: createOffscreenSprite(CACTUS_SINGLE, px, fg),
    cactusCluster: createOffscreenSprite(CACTUS_CLUSTER, px, fg),
    cloud: createOffscreenSprite(CLOUD_SPRITE, Math.max(2, px - 1), cloudColor),
  };
  return cachedSprites;
}

interface ObstacleSpec {
  offset: number;
  kind: 'single' | 'cluster';
}

const CYCLE_WIDTH = 2400;
const OBSTACLES: ObstacleSpec[] = [
  { offset: 480, kind: 'single' },
  { offset: 960, kind: 'cluster' },
  { offset: 1460, kind: 'single' },
  { offset: 1920, kind: 'cluster' },
];

export function drawDinoRunner(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  animTime: number,
  status: PlaybackStatus,
  config: VisualConfig,
  fontFamily: string
): void {
  const isClassic = config.dinoStyle === 'classic';
  const bg = isClassic ? '#F7F7F7' : config.screenBg;
  const fg = isClassic ? '#535353' : config.waveformColor;
  const mutedFg = isClassic ? '#8A8A8A' : config.timerGhostColor;
  const cloudColor = isClassic ? '#DCDCDC' : config.screenGrid;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();

  ctx.fillStyle = bg;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  const px = Math.max(2, Math.floor(rect.h / 42));
  const sprites = getSprites(px, fg, cloudColor);
  const groundY = rect.y + rect.h - 24;
  const dinoX = rect.x + 88;
  const speed = 320;
  const activeTime = status === 'stopped' ? 0 : animTime;
  const worldOffset = (activeTime * speed) % CYCLE_WIDTH;

  // Scrolling clouds (single drawImage per cloud)
  const cloudSpeed = 48;
  const cloudOffset = (activeTime * cloudSpeed) % (rect.w + 260);
  const clouds = [0.22, 0.58, 0.88];
  for (let i = 0; i < clouds.length; i++) {
    const cx =
      rect.x + ((clouds[i] * (rect.w + 200) - cloudOffset + (rect.w + 260)) % (rect.w + 260)) - 100;
    const cy = rect.y + 18 + (i % 2) * 16;
    ctx.drawImage(sprites.cloud as CanvasImageSource, Math.round(cx), Math.round(cy));
  }

  // Ground horizon line & scrolling desert pebbles
  ctx.fillStyle = fg;
  ctx.fillRect(rect.x, groundY, rect.w, 2);

  const pebbleSpacing = 64;
  const pebbleShift = Math.floor(activeTime * speed) % pebbleSpacing;
  for (let gx = rect.x - pebbleShift; gx < rect.x + rect.w + pebbleSpacing; gx += pebbleSpacing) {
    const bucket = Math.floor((gx + Math.floor(activeTime * speed)) / pebbleSpacing);
    ctx.fillRect(gx + 12, groundY + 6, 6, 2);
    if (bucket % 3 === 0) {
      ctx.fillRect(gx + 34, groundY + 10, 4, 2);
    }
    if (bucket % 4 === 0) {
      ctx.fillStyle = bg;
      ctx.fillRect(gx + 44, groundY - 2, 10, 4);
      ctx.fillStyle = fg;
      ctx.fillRect(gx + 44, groundY - 2, 10, 2);
    }
  }

  // Compute cactus screen X positions & auto-jump offset for the T-Rex
  const jumpWindowBefore = 118;
  const jumpWindowAfter = 78;
  const maxJumpH = Math.min(54, Math.round(rect.h * 0.42));
  let jumpOffset = 0;

  for (const obs of OBSTACLES) {
    for (let wrap = -1; wrap <= 1; wrap++) {
      const obsScreenX = rect.x + obs.offset + wrap * CYCLE_WIDTH - worldOffset + 420;
      if (obsScreenX < rect.x - 100 || obsScreenX > rect.x + rect.w + 100) continue;

      const sprite = obs.kind === 'cluster' ? sprites.cactusCluster : sprites.cactusSingle;
      ctx.drawImage(
        sprite as CanvasImageSource,
        Math.round(obsScreenX),
        groundY - sprite.height + 2
      );

      const rel = obsScreenX - dinoX;
      if (rel <= jumpWindowBefore && rel >= -jumpWindowAfter) {
        const progress = (jumpWindowBefore - rel) / (jumpWindowBefore + jumpWindowAfter);
        const arc = 4 * maxJumpH * progress * (1 - progress);
        if (arc > jumpOffset) {
          jumpOffset = arc;
        }
      }
    }
  }

  // Draw Pixel T-Rex via cached sprite stamp
  const dinoSprite =
    status === 'stopped' || jumpOffset > 4
      ? sprites.dinoIdle
      : Math.floor(activeTime * 10) % 2 === 0
        ? sprites.dinoRunA
        : sprites.dinoRunB;
  const dinoTopY = groundY - dinoSprite.height + 2 - Math.round(jumpOffset);
  ctx.drawImage(dinoSprite as CanvasImageSource, dinoX, dinoTopY);

  // Top-right retro HI + current score readout
  const score = Math.min(999999, Math.floor(activeTime * 14));
  const hiScore = Math.max(2005, score);
  ctx.font = `bold 18px ${fontFamily}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'right';
  ctx.fillStyle = mutedFg;
  const scoreStr = String(score).padStart(5, '0');
  const hiStr = `HI ${String(hiScore).padStart(6, '0')}`;
  ctx.fillText(`${hiStr}  ${scoreStr}`, rect.x + rect.w - 16, rect.y + 8);

  if (status !== 'playing') {
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedFg;
    ctx.font = `15px ${fontFamily}`;
    ctx.fillText(status === 'paused' ? 'PAUSED' : 'PRESS PLAY', rect.x + 12, rect.y + 8);
  }

  ctx.restore();
}

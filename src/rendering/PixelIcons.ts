import type { Rect } from '../constants/layout';

export function drawPixelCdIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angleRad: number
): void {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2 - 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  ctx.fillStyle = '#181818';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#D8DCE0';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r - 1.5), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7FD4FF';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, Math.max(1, r - 2), -0.45, 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FF9FD6';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, Math.max(1, r - 2), Math.PI - 0.45, Math.PI + 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#A8FF9F';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, Math.max(1, r - 2), 0.35, 0.72);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#9BA2AA';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#101010';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawTransportGlyph(
  ctx: CanvasRenderingContext2D,
  kind: 'prev' | 'rew' | 'play' | 'pause' | 'stop' | 'fwd' | 'next' | 'eject',
  rect: Rect,
  color: string,
  offsetX = 0,
  offsetY = 0
): void {
  const cx = Math.round(rect.x + rect.w / 2 + offsetX);
  const cy = Math.round(rect.y + rect.h / 2 + offsetY);
  ctx.fillStyle = color;

  if (kind === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 13);
    ctx.lineTo(cx + 15, cy);
    ctx.lineTo(cx - 10, cy + 13);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (kind === 'pause') {
    ctx.fillRect(cx - 10, cy - 11, 7, 22);
    ctx.fillRect(cx + 3, cy - 11, 7, 22);
    return;
  }

  if (kind === 'stop') {
    ctx.fillRect(cx - 10, cy - 10, 20, 20);
    return;
  }

  if (kind === 'prev') {
    ctx.fillRect(cx - 16, cy - 10, 4, 20);
    ctx.beginPath();
    ctx.moveTo(cx - 1, cy - 10);
    ctx.lineTo(cx - 12, cy);
    ctx.lineTo(cx - 1, cy + 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 10);
    ctx.lineTo(cx + 1, cy);
    ctx.lineTo(cx + 12, cy + 10);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (kind === 'rew') {
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 10);
    ctx.lineTo(cx - 14, cy);
    ctx.lineTo(cx - 2, cy + 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 10);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 12, cy + 10);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (kind === 'fwd') {
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 10);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - 12, cy + 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 10);
    ctx.lineTo(cx + 14, cy);
    ctx.lineTo(cx + 2, cy + 10);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (kind === 'next') {
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 10);
    ctx.lineTo(cx - 1, cy);
    ctx.lineTo(cx - 12, cy + 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 1, cy - 10);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx + 1, cy + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(cx + 12, cy - 10, 4, 20);
    return;
  }

  if (kind === 'eject') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 12, cy + 2);
    ctx.lineTo(cx - 12, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 12, cy + 6, 24, 5);
  }
}

export function drawCheckboxCheckmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, Math.round(size * 0.14));
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.22, y + size * 0.52);
  ctx.lineTo(x + size * 0.42, y + size * 0.74);
  ctx.lineTo(x + size * 0.78, y + size * 0.28);
  ctx.stroke();
}

export function drawWindowControlGlyph(
  ctx: CanvasRenderingContext2D,
  kind: 'min' | 'max' | 'close',
  rect: Rect,
  color: string,
  offset = 0
): void {
  const cx = Math.round(rect.x + rect.w / 2 + offset);
  const cy = Math.round(rect.y + rect.h / 2 + offset);
  ctx.fillStyle = color;

  if (kind === 'min') {
    ctx.fillRect(cx - 7, cy + 5, 14, 4);
    return;
  }

  if (kind === 'max') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 7, cy - 7, 14, 14);
    ctx.fillRect(cx - 8, cy - 8, 16, 4);
    return;
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 6);
  ctx.lineTo(cx + 6, cy + 6);
  ctx.moveTo(cx + 6, cy - 6);
  ctx.lineTo(cx - 6, cy + 6);
  ctx.stroke();
}

const PIXEL_DIGITS: Record<string, string[]> = {
  '0': ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
  '1': ['..##.', '.###.', '..##.', '..##.', '..##.', '..##.', '.####'],
  '2': ['.###.', '##.##', '...##', '.###.', '##...', '##...', '#####'],
  '3': ['.###.', '##.##', '...##', '.###.', '...##', '##.##', '.###.'],
  '4': ['##.##', '##.##', '##.##', '#####', '...##', '...##', '...##'],
  '5': ['#####', '##...', '####.', '...##', '...##', '##.##', '.###.'],
  '6': ['.###.', '##...', '####.', '##.##', '##.##', '##.##', '.###.'],
  '7': ['#####', '...##', '...##', '..##.', '.##..', '.##..', '.##..'],
  '8': ['.###.', '##.##', '##.##', '.###.', '##.##', '##.##', '.###.'],
  '9': ['.###.', '##.##', '##.##', '.####', '...##', '...##', '.###.'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  ':': ['...', '...', '.#.', '...', '.#.', '...', '...'],
};

export function measureLcdTimeWidth(text: string, digitW: number): number {
  const px = Math.max(4, Math.round(digitW / 5));
  const gap = px;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const glyph = PIXEL_DIGITS[text[i]];
    const cols = glyph ? glyph[0].length : 5;
    total += cols * px + (i < text.length - 1 ? gap : 0);
  }
  return total;
}

export function drawLcdTimeString(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  digitW: number,
  digitH: number,
  activeColor: string
): void {
  const pxW = Math.max(4, Math.round(digitW / 5));
  const pxH = Math.max(4, Math.round(digitH / 7));
  const gap = pxW;
  let cursorX = Math.round(x);

  ctx.fillStyle = activeColor;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const pattern = PIXEL_DIGITS[ch] ?? PIXEL_DIGITS['0'];
    const cols = pattern[0].length;
    for (let r = 0; r < pattern.length; r++) {
      const row = pattern[r];
      for (let c = 0; c < cols; c++) {
        if (row[c] === '#') {
          ctx.fillRect(cursorX + c * pxW, Math.round(y) + r * pxH, pxW, pxH);
        }
      }
    }
    cursorX += cols * pxW + gap;
  }
}

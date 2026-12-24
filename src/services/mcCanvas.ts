import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GlobalFonts,
  createCanvas,
  loadImage,
  type Canvas,
  type Image,
  type SKRSContext2D,
} from '@napi-rs/canvas';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FONTS_DIR = resolve(__dirname, '..', '..', 'assets', 'fonts');

let fontsInitialized = false;
export const FONT_FAMILY = 'Pixelify Sans';

export function ensureFontsRegistered(): void {
  if (fontsInitialized) return;
  fontsInitialized = true;

  const files = [
    'PixelifySans-Regular.ttf',
    'PixelifySans-SemiBold.ttf',
    'PixelifySans-Bold.ttf',
  ];

  for (const file of files) {
    const fullPath = resolve(FONTS_DIR, file);
    if (existsSync(fullPath)) {
      GlobalFonts.registerFromPath(fullPath, FONT_FAMILY);
    }
  }
}

export function createMcCanvas(
  width: number,
  height: number
): { canvas: Canvas; ctx: SKRSContext2D } {
  ensureFontsRegistered();
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function hash2d(x: number, y: number, seed = 1337): number {
  let n =
    Math.imul(x, 374761393) +
    Math.imul(y, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 0xffffffff;
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('tr-TR');
}

export function formatPlaytime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);

  if (days > 0) return `${days}g ${hours}sa ${minutes}dk`;
  if (hours > 0) return `${hours}sa ${minutes}dk`;
  return `${minutes}dk`;
}

export function formatDateTr(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Bilinmiyor';
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTr(input: string | number): string {
  const ms = typeof input === 'number' ? input : Date.parse(input);
  if (Number.isNaN(ms)) return 'Bilinmiyor';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} sa önce`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} gün önce`;
  return new Date(ms).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMoney(moneyMinor: number): string {
  return `${(moneyMinor / 100).toLocaleString('tr-TR', {
    maximumFractionDigits: 2,
  })}$`;
}

export function formatTry(amount: number): string {
  return `${amount.toLocaleString('tr-TR')} ₺`;
}

export function drawPixelText(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  shadowOffset = 2,
  shadowColor = 'rgba(0, 0, 0, 0.78)'
): void {
  if (shadowOffset > 0) {
    ctx.fillStyle = shadowColor;
    ctx.fillText(text, x + shadowOffset, y + shadowOffset);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function truncateTextToWidth(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}...`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result.trimEnd()}...`;
}

export function wrapText(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current =
          ctx.measureText(word).width > maxWidth
            ? truncateTextToWidth(ctx, word, maxWidth)
            : word;
      }
    }
    if (current) lines.push(current);
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  if (maxLines && lines.length > maxLines) {
    const sliced = lines.slice(0, maxLines);
    sliced[maxLines - 1] = truncateTextToWidth(
      ctx,
      sliced[maxLines - 1].replace(/\.*$/, ''),
      maxWidth
    );
    return sliced;
  }

  return lines;
}

export function drawMinecraftPanel(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    fill?: string;
    outerBorder?: string;
    topHighlight?: string;
    bottomShadow?: string;
    accentTop?: string;
    accentLeft?: string;
    recessed?: boolean;
  } = {}
): void {
  const {
    fill = '#181b24',
    outerBorder = '#08090d',
    topHighlight = options.recessed ? '#0d0f15' : '#32374a',
    bottomShadow = options.recessed ? '#2c3142' : '#0f1118',
    accentTop,
    accentLeft,
  } = options;

  ctx.fillStyle = outerBorder;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  ctx.fillStyle = topHighlight;
  ctx.fillRect(x + 2, y + 2, w - 4, 2);
  ctx.fillRect(x + 2, y + 2, 2, h - 4);

  ctx.fillStyle = bottomShadow;
  ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
  ctx.fillRect(x + w - 4, y + 2, 2, h - 4);

  if (accentTop) {
    ctx.fillStyle = accentTop;
    ctx.fillRect(x + 2, y + 2, w - 4, 3);
  }
  if (accentLeft) {
    ctx.fillStyle = accentLeft;
    ctx.fillRect(x + 2, y + 2, 4, h - 4);
  }
}

export function drawDeepslateBackground(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  ctx.fillStyle = '#11131a';
  ctx.fillRect(0, 0, width, height);

  const cell = 12;
  for (let py = 0; py < height; py += cell) {
    for (let px = 0; px < width; px += cell) {
      const r = hash2d(px, py, 42);
      if (r > 0.72) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.022)';
        ctx.fillRect(px, py, cell, cell);
      } else if (r < 0.24) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < height; y += 48) {
    ctx.fillRect(0, y, width, 2);
    const offset = (y / 48) % 2 === 0 ? 0 : 48;
    for (let x = offset; x < width; x += 96) {
      ctx.fillRect(x, y, 2, 48);
    }
  }

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255, 210, 63, 0.04)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function drawCardBase(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  drawDeepslateBackground(ctx, width, height);
  drawMinecraftPanel(ctx, 8, 8, width - 16, height - 16, {
    fill: 'rgba(17, 19, 26, 0.55)',
    outerBorder: '#06070a',
    topHighlight: '#363b4e',
    bottomShadow: '#0d0f15',
  });

  const corners: Array<[number, number]> = [
    [12, 12],
    [width - 20, 12],
    [12, height - 20],
    [width - 20, height - 20],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(cx, cy, 8, 8);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(cx, cy, 3, 3);
  }
}

export function drawCardHeader(
  ctx: SKRSContext2D,
  width: number,
  options: {
    badge: string;
    badgeBg?: string;
    badgeBorder?: string;
    badgeText?: string;
    title: string;
    subtitle?: string;
    brandText?: string;
    icon?: PixelSprite;
  }
): number {
  const padX = 28;
  const brandText = options.brandText ?? 'TESMP.NET';

  // Top-right TeSMP brand pill
  ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
  const brandW = Math.ceil(ctx.measureText(brandText).width) + 24;
  const brandX = width - padX - brandW;
  const brandY = 28;
  drawMinecraftPanel(ctx, brandX, brandY, brandW, 32, {
    fill: '#241e0d',
    outerBorder: '#08090d',
    topHighlight: '#ffd23f',
    bottomShadow: '#141007',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, brandText, brandX + brandW / 2, brandY + 17, '#ffd23f', 2);

  // Category / status badge pill
  ctx.font = `700 15px "${FONT_FAMILY}", sans-serif`;
  const badgeUpper = options.badge.toLocaleUpperCase('tr-TR');
  const badgeW = Math.ceil(ctx.measureText(badgeUpper).width) + 22;
  drawMinecraftPanel(ctx, padX, 28, badgeW, 30, {
    fill: options.badgeBg ?? '#2a220c',
    outerBorder: '#07080b',
    topHighlight: options.badgeBorder ?? '#ffd23f',
    bottomShadow: '#0b0c10',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(
    ctx,
    badgeUpper,
    padX + badgeW / 2,
    44,
    options.badgeText ?? '#ffe57f',
    2
  );

  // Optional pixel icon next to title
  let titleX = padX;
  const titleY = 68;
  if (options.icon) {
    drawPixelSprite(ctx, options.icon.grid, options.icon.palette, padX, titleY + 4, 4);
    titleX += 42;
  }

  ctx.font = `700 36px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(
    ctx,
    truncateTextToWidth(ctx, options.title, width - titleX - padX),
    titleX,
    titleY,
    '#ffffff',
    3,
    'rgba(0, 0, 0, 0.85)'
  );

  let dividerY = 116;
  if (options.subtitle) {
    ctx.font = `400 16px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(
      ctx,
      truncateTextToWidth(ctx, options.subtitle, width - padX * 2),
      padX,
      112,
      '#9ca3af',
      1
    );
    dividerY = 138;
  }

  ctx.fillStyle = '#07080b';
  ctx.fillRect(padX, dividerY, width - padX * 2, 2);
  ctx.fillStyle = '#2d3244';
  ctx.fillRect(padX, dividerY + 2, width - padX * 2, 2);

  return dividerY + 18;
}

export function drawCardFooter(
  ctx: SKRSContext2D,
  width: number,
  height: number,
  leftText: string,
  rightText: string,
  rightColor = '#ffd23f'
): void {
  const padX = 28;
  const footerH = 44;
  const footerY = height - 24 - footerH;
  drawMinecraftPanel(ctx, padX, footerY, width - padX * 2, footerH, {
    fill: '#131620',
    outerBorder: '#08090d',
    recessed: true,
  });

  ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawPixelText(ctx, leftText, padX + 16, footerY + footerH / 2, '#9ca3af', 1);

  ctx.textAlign = 'right';
  drawPixelText(
    ctx,
    rightText,
    width - padX - 16,
    footerY + footerH / 2,
    rightColor,
    1
  );
}

export function drawMinecraftBar(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  options: {
    fillColor?: string;
    highlightColor?: string;
    remainderColor?: string;
    segments?: number;
  } = {}
): void {
  const {
    fillColor = '#55ff55',
    highlightColor = '#b9fbc0',
    remainderColor = '#252a38',
    segments = 10,
  } = options;

  const clamped = Math.max(0, Math.min(1, ratio));

  ctx.fillStyle = '#07090d';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = remainderColor;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

  const fillW = Math.round((w - 2) * clamped);
  if (fillW > 0) {
    ctx.fillStyle = fillColor;
    ctx.fillRect(x + 1, y + 1, fillW, h - 2);
    ctx.fillStyle = highlightColor;
    ctx.fillRect(x + 1, y + 1, fillW, Math.max(2, Math.floor((h - 2) * 0.35)));
  }

  if (segments > 1) {
    ctx.fillStyle = '#07090d';
    for (let i = 1; i < segments; i++) {
      const sx = x + Math.round((w * i) / segments);
      ctx.fillRect(sx, y, 2, h);
    }
  }
}

export function drawIsometricBlock(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  halfW: number,
  halfD: number,
  height: number,
  colors: {
    top: string;
    topTrim?: string;
    left: string;
    right: string;
    outline: string;
    accentStripe?: string;
  }
): void {
  const topN = { x: cx, y: topCy - halfD };
  const topE = { x: cx + halfW, y: topCy };
  const topS = { x: cx, y: topCy + halfD };
  const topW = { x: cx - halfW, y: topCy };

  const botE = { x: topE.x, y: topE.y + height };
  const botS = { x: topS.x, y: topS.y + height };
  const botW = { x: topW.x, y: topW.y + height };

  ctx.beginPath();
  ctx.moveTo(topN.x, topN.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(topW.x, topW.y);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = 1.5;
  const steps = 4;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    ctx.beginPath();
    ctx.moveTo(topN.x + (topE.x - topN.x) * t, topN.y + (topE.y - topN.y) * t);
    ctx.lineTo(topW.x + (topS.x - topW.x) * t, topW.y + (topS.y - topW.y) * t);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topN.x + (topW.x - topN.x) * t, topN.y + (topW.y - topN.y) * t);
    ctx.lineTo(topE.x + (topS.x - topE.x) * t, topE.y + (topS.y - topE.y) * t);
    ctx.stroke();
  }

  if (colors.topTrim) {
    ctx.strokeStyle = colors.topTrim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(topN.x, topN.y + 4);
    ctx.lineTo(topE.x - 8, topE.y);
    ctx.lineTo(topS.x, topS.y - 4);
    ctx.lineTo(topW.x + 8, topW.y);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.lineTo(botW.x, botW.y);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(topS.x, topS.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(botE.x, botE.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();

  if (colors.accentStripe) {
    const stripeH = Math.min(8, Math.floor(height * 0.26));
    ctx.beginPath();
    ctx.moveTo(topW.x, topW.y);
    ctx.lineTo(topS.x, topS.y);
    ctx.lineTo(topS.x, topS.y + stripeH);
    ctx.lineTo(topW.x, topW.y + stripeH);
    ctx.closePath();
    ctx.fillStyle = colors.accentStripe;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(topS.x, topS.y);
    ctx.lineTo(topE.x, topE.y);
    ctx.lineTo(topE.x, topE.y + stripeH);
    ctx.lineTo(topS.x, topS.y + stripeH);
    ctx.closePath();
    ctx.fillStyle = colors.accentStripe;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1.5;
  const midH = Math.floor(height * 0.55);
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y + midH);
  ctx.lineTo(topS.x, topS.y + midH);
  ctx.lineTo(topE.x, topE.y + midH);
  ctx.stroke();

  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topN.x, topN.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(botE.x, botE.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.lineTo(botW.x, botW.y);
  ctx.lineTo(topW.x, topW.y);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.moveTo(topS.x, topS.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.stroke();
}

export interface PixelSprite {
  grid: string[];
  palette: Record<string, string>;
}

export function drawPixelSprite(
  ctx: SKRSContext2D,
  grid: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  pixelSize: number
): void {
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + col * pixelSize, y + row * pixelSize, pixelSize, pixelSize);
    }
  }
}

export async function loadRemoteImage(
  url: string,
  timeoutMs = 7_000
): Promise<Image | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'tesmp-statistics-bot/1.0' },
    });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    return await loadImage(buffer);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export const ICONS: Record<string, PixelSprite> = {
  sword: {
    grid: [
      '......DD',
      '.....DDD',
      '....DDL.',
      '...DDL..',
      '.GGDL...',
      '..GG....',
      '.B.G....',
      'B.......',
    ],
    palette: { D: '#4deeea', L: '#9ff9f7', G: '#ffd23f', B: '#8b5a2b' },
  },
  skull: {
    grid: [
      '.WWWWWW.',
      'WWWWWWWW',
      'WDDWWDDW',
      'WDDWWDDW',
      'WWWGWWWW',
      '.WWWWWW.',
      '.W.WW.W.',
      '........',
    ],
    palette: { W: '#e5e7eb', G: '#9ca3af', D: '#1f2937' },
  },
  star: {
    grid: [
      '...YY...',
      '...YY...',
      'YYYYYYYY',
      '.YYLLYY.',
      '..YYYY..',
      '.YY..YY.',
      'YY....YY',
      '........',
    ],
    palette: { Y: '#ffd23f', L: '#fff3b0' },
  },
  clock: {
    grid: [
      '..GGGG..',
      '.GDDDDG.',
      'GDDBBDDG',
      'GDDBYDDG',
      'GDDDYYDG',
      'GDDDDDDG',
      '.GDDDDG.',
      '..GGGG..',
    ],
    palette: { G: '#ffd23f', D: '#1e293b', B: '#60a5fa', Y: '#fef08a' },
  },
  creeper: {
    grid: [
      'GGGGGGGG',
      'GLGGLGGG',
      'GBBGGBBG',
      'GBBGGBBG',
      'GGGBBGGG',
      'GGBBBBGG',
      'GGBGGBGG',
      'GGGGGGGG',
    ],
    palette: { G: '#22c55e', L: '#4ade80', B: '#0b0f14' },
  },
  pickaxe: {
    grid: [
      '..DDDD..',
      '.DDLLDD.',
      'DD..B.DD',
      '....B...',
      '...B....',
      '..B.....',
      '.B......',
      'B.......',
    ],
    palette: { D: '#38bdf8', L: '#bae6fd', B: '#a16207' },
  },
  block: {
    grid: [
      'GGGGGGGG',
      'GLGGLGGG',
      'GGDGGDGG',
      'DDDDDDDD',
      'DDBDDDBB',
      'DDDDDDDD',
      'DBDDDDDD',
      'DDDDDDDD',
    ],
    palette: { G: '#4ade80', L: '#86efac', D: '#925d37', B: '#6d4326' },
  },
  nether: {
    grid: [
      'RRRRRRRR',
      'RDDRDRRR',
      'RRRLRDRR',
      'RDRRRROR',
      'RRORDRRR',
      'RDRRRLRR',
      'RRDRRDRR',
      'RRRRRRRR',
    ],
    palette: { R: '#991b1b', D: '#5f1111', L: '#ef4444', O: '#f97316' },
  },
  beacon: {
    grid: [
      'CCCCCCCC',
      'CLLLLLLC',
      'CLWWWWLC',
      'CLWWWWLC',
      'CLLLLLLC',
      'CCCCCCCC',
      'DDDDDDDD',
      'BBBBBBBB',
    ],
    palette: { C: '#38bdf8', L: '#7dd3fc', W: '#e0f2fe', D: '#334155', B: '#1e293b' },
  },
  crown: {
    grid: [
      '........',
      'Y..YY..Y',
      'YY.YY.YY',
      'YYYYYYYY',
      'YLYRRYLY',
      'YYYYYYYY',
      'GGGGGGGG',
      '........',
    ],
    palette: { Y: '#ffd23f', L: '#fff3b0', R: '#ef4444', G: '#b45309' },
  },
  key: {
    grid: [
      '..GGGG..',
      '.GYYYYG.',
      '.GY..YG.',
      '..GGGG..',
      '...GG...',
      '...GGY..',
      '...GG...',
      '...GGY..',
    ],
    palette: { G: '#d97706', Y: '#fde047' },
  },
  shard: {
    grid: [
      '...PP...',
      '..PLLP..',
      '.PLWWLP.',
      '.PLWWLP.',
      '..PLLP..',
      '..PPPP..',
      '...PP...',
      '........',
    ],
    palette: { P: '#a855f7', L: '#d8b4fe', W: '#faf5ff' },
  },
  emerald: {
    grid: [
      '..GGGG..',
      '.GLLLLG.',
      'GLWWWWLG',
      'GLWWGGLG',
      'GLGGGGLG',
      '.GDDDDG.',
      '..GGGG..',
      '........',
    ],
    palette: { G: '#16a34a', L: '#4ade80', W: '#dcfce7', D: '#14532d' },
  },
  book: {
    grid: [
      '.BBBBBB.',
      'BWWWWWWB',
      'BWBBBBWB',
      'BWWWWWWB',
      'BWBBBBWB',
      'BWWWWWWB',
      'BGGGGGG.',
      '.BBBBBB.',
    ],
    palette: { B: '#7c2d12', W: '#fef3c7', G: '#ffd23f' },
  },
  shield: {
    grid: [
      '.BBBBBB.',
      'BSSSSSSB',
      'BSRRRRBS',
      'BSRRRRBS',
      'BSSSSSSB',
      '.BSSSSB.',
      '..BSSB..',
      '...BB...',
    ],
    palette: { B: '#94a3b8', S: '#334155', R: '#ef4444' },
  },
  anvil: {
    grid: [
      'LLLLLLLL',
      'DDDDDDDD',
      '.DDDDDD.',
      '..DDDD..',
      '..DDDD..',
      '.DDDDDD.',
      'DDDDDDDD',
      'BBBBBBBB',
    ],
    palette: { L: '#94a3b8', D: '#475569', B: '#1e293b' },
  },
};

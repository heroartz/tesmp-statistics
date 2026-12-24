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

export const FONTS = {
  display: 'Pixelify Sans',
  sans: 'Inter',
  mono: 'JetBrains Mono',
} as const;

export const COLORS = {
  bg: '#09090B',
  surface: '#111113',
  surfaceSubtle: '#151518',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',

  // Single brand accent (TeSMP Gold, restrained)
  accent: '#F5C451',
  accentBg: 'rgba(245, 196, 81, 0.10)',
  accentBorder: 'rgba(245, 196, 81, 0.24)',

  // Strict text hierarchy
  textPrimary: '#FAFAFA',
  textSecondary: '#D4D4D8',
  textMuted: '#88888E',
  textDim: '#63636B',

  // Low-saturation semantic colors (ONLY for semantic states)
  positive: '#34D399',
  positiveBg: 'rgba(52, 211, 153, 0.10)',
  positiveBorder: 'rgba(52, 211, 153, 0.24)',

  negative: '#F87171',
  negativeBg: 'rgba(248, 113, 113, 0.10)',
  negativeBorder: 'rgba(248, 113, 113, 0.24)',

  warning: '#FBBF24',
  warningBg: 'rgba(251, 191, 36, 0.10)',
  warningBorder: 'rgba(251, 191, 36, 0.24)',

  track: '#1D1D21',
} as const;

export function ensureFontsRegistered(): void {
  if (fontsInitialized) return;
  fontsInitialized = true;

  const fontFiles: Array<[string, string]> = [
    ['PixelifySans-Regular.ttf', FONTS.display],
    ['PixelifySans-SemiBold.ttf', FONTS.display],
    ['PixelifySans-Bold.ttf', FONTS.display],
    ['Inter-Regular.ttf', FONTS.sans],
    ['Inter-Medium.ttf', FONTS.sans],
    ['Inter-SemiBold.ttf', FONTS.sans],
    ['Inter-Bold.ttf', FONTS.sans],
    ['JetBrainsMono-Regular.ttf', FONTS.mono],
    ['JetBrainsMono-Medium.ttf', FONTS.mono],
    ['JetBrainsMono-SemiBold.ttf', FONTS.mono],
    ['JetBrainsMono-Bold.ttf', FONTS.mono],
  ];

  for (const [file, family] of fontFiles) {
    const fullPath = resolve(FONTS_DIR, file);
    if (existsSync(fullPath)) {
      GlobalFonts.registerFromPath(fullPath, family);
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
  ctx.imageSmoothingEnabled = true;
  return { canvas, ctx };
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

export function truncateTextToWidth(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result.trimEnd()}…`;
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
      sliced[maxLines - 1].replace(/[….]*$/, ''),
      maxWidth
    );
    return sliced;
  }

  return lines;
}

export function traceRoundedRect(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawCardBase(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle single 1px edge hairline so the card separates cleanly on Discord dark UI
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
}

export function drawSurface(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    fill?: string;
    border?: string;
    radius?: number;
  } = {}
): void {
  const {
    fill = COLORS.surface,
    border = COLORS.border,
    radius = 8,
  } = options;

  traceRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();

  if (border) {
    traceRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function drawDividerH(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  color: string = COLORS.border
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, Math.round(y), w, 1);
}

export function drawDividerV(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  h: number,
  color: string = COLORS.border
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), y, 1, h);
}

export function drawBadge(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  text: string,
  options: {
    fill?: string;
    border?: string;
    textColor?: string;
    dotColor?: string;
    height?: number;
    fontSize?: number;
    mono?: boolean;
  } = {}
): number {
  const {
    fill = 'rgba(255, 255, 255, 0.05)',
    border = COLORS.borderStrong,
    textColor = COLORS.textSecondary,
    dotColor,
    height = 24,
    fontSize = 12,
    mono = false,
  } = options;

  ctx.font = `600 ${fontSize}px "${mono ? FONTS.mono : FONTS.sans}", sans-serif`;
  const textW = Math.ceil(ctx.measureText(text).width);
  const padX = 10;
  const dotSpace = dotColor ? 12 : 0;
  const totalW = padX * 2 + dotSpace + textW;

  drawSurface(ctx, x, y, totalW, height, { fill, border, radius: 5 });

  const midY = y + height / 2;
  if (dotColor) {
    ctx.beginPath();
    ctx.arc(x + padX + 3, midY, 3, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX + dotSpace, midY + 0.5);

  return totalW;
}

export function drawProgressBar(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  options: {
    fillColor?: string;
    trackColor?: string;
  } = {}
): void {
  const { fillColor = COLORS.accent, trackColor = COLORS.track } = options;
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = h / 2;

  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = trackColor;
  ctx.fill();

  const fillW = Math.round(w * clamped);
  if (fillW > 0) {
    traceRoundedRect(ctx, x, y, Math.max(h, fillW), h, r);
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
}

export function drawCleanHeader(
  ctx: SKRSContext2D,
  width: number,
  options: {
    eyebrow?: string;
    badge?: {
      text: string;
      fill?: string;
      border?: string;
      textColor?: string;
      dotColor?: string;
    };
    title: string;
    subtitle?: string;
    brandText?: string;
  }
): number {
  const padX = 32;
  const topY = 28;
  const brandText = options.brandText ?? 'TESMP.NET';

  // Right-aligned flat brand mark (Pixelify Sans, single brand accent, no box)
  ctx.font = `700 16px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.accent;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(brandText, width - padX, topY + 4);

  let cursorY = topY;

  if (options.badge) {
    drawBadge(ctx, padX, cursorY, options.badge.text, {
      fill: options.badge.fill,
      border: options.badge.border,
      textColor: options.badge.textColor,
      dotColor: options.badge.dotColor,
      height: 24,
      fontSize: 11,
    });
    cursorY += 32;
  } else if (options.eyebrow) {
    ctx.font = `600 11px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(options.eyebrow.toLocaleUpperCase('tr-TR'), padX, cursorY + 4);
    cursorY += 24;
  }

  // Main display title (Pixelify Sans ONLY here)
  ctx.font = `700 32px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.textPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const maxTitleW = width - padX * 2 - 140;
  ctx.fillText(truncateTextToWidth(ctx, options.title, maxTitleW), padX, cursorY);
  cursorY += 38;

  if (options.subtitle) {
    ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText(
      truncateTextToWidth(ctx, options.subtitle, width - padX * 2),
      padX,
      cursorY
    );
    cursorY += 24;
  }

  const dividerY = cursorY + 10;
  drawDividerH(ctx, padX, dividerY, width - padX * 2);

  return dividerY + 20;
}

export function drawCleanFooter(
  ctx: SKRSContext2D,
  width: number,
  height: number,
  leftText: string,
  rightText: string,
  rightColor: string = COLORS.textMuted
): void {
  const padX = 32;
  const dividerY = height - 48;
  drawDividerH(ctx, padX, dividerY, width - padX * 2);

  const textY = dividerY + 24;
  ctx.font = `400 13px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftText, padX, textY);

  ctx.font = `500 13px "${FONTS.mono}", monospace`;
  ctx.fillStyle = rightColor;
  ctx.textAlign = 'right';
  ctx.fillText(rightText, width - padX, textY);
}

/**
 * Draws a crisp single-color pixel glyph directly onto the surface (no enclosing box).
 */
export function drawMonoGlyph(
  ctx: SKRSContext2D,
  grid: string[],
  x: number,
  y: number,
  pixelSize: number,
  color: string
): void {
  ctx.fillStyle = color;
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '#') {
        ctx.fillRect(x + c * pixelSize, y + r * pixelSize, pixelSize, pixelSize);
      }
    }
  }
}

export const GLYPHS = {
  sword: [
    '......##',
    '.....###',
    '....###.',
    '...###..',
    '.##.#...',
    '..##....',
    '.#.#....',
    '#.......',
  ],
  skull: [
    '.######.',
    '########',
    '##.##.##',
    '##.##.##',
    '########',
    '.######.',
    '..#..#..',
    '........',
  ],
  star: [
    '...##...',
    '...##...',
    '########',
    '.######.',
    '..####..',
    '.##..##.',
    '##....##',
    '........',
  ],
  clock: [
    '..####..',
    '.#....#.',
    '#..#...#',
    '#..#...#',
    '#..###.#',
    '#......#',
    '.#....#.',
    '..####..',
  ],
  creeper: [
    '########',
    '#......#',
    '#.##.##.',
    '#.##.##.',
    '#..##..#',
    '#.####.#',
    '#.#..#.#',
    '########',
  ],
  pickaxe: [
    '.######.',
    '##.##.##',
    '#..##..#',
    '...##...',
    '...##...',
    '...##...',
    '...##...',
    '...##...',
  ],
  cube: [
    '..####..',
    '.######.',
    '########',
    '###..###',
    '###..###',
    '########',
    '.######.',
    '..####..',
  ],
  crown: [
    '........',
    '#..##..#',
    '##.##.##',
    '########',
    '########',
    '########',
    '.######.',
    '........',
  ],
  key: [
    '..####..',
    '.#....#.',
    '.#....#.',
    '..####..',
    '...##...',
    '...###..',
    '...##...',
    '...###..',
  ],
  shard: [
    '...##...',
    '..####..',
    '.######.',
    '.######.',
    '..####..',
    '...##...',
    '........',
    '........',
  ],
} as const;

/**
 * Minimal architectural dark-slate isometric block for the skin podium.
 * Zero glow, zero neon stripes — crisp geometry and subtle 1px edge highlights.
 */
export function drawArchitecturalBlock(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  halfW: number,
  halfD: number,
  height: number,
  colors: {
    top: string;
    left: string;
    right: string;
    edge: string;
    topAccent?: string;
  }
): void {
  const topN = { x: cx, y: topCy - halfD };
  const topE = { x: cx + halfW, y: topCy };
  const topS = { x: cx, y: topCy + halfD };
  const topW = { x: cx - halfW, y: topCy };

  const botE = { x: topE.x, y: topE.y + height };
  const botS = { x: topS.x, y: topS.y + height };
  const botW = { x: topW.x, y: topW.y + height };

  // Top face
  ctx.beginPath();
  ctx.moveTo(topN.x, topN.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(topW.x, topW.y);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();

  // Left face
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.lineTo(botW.x, botW.y);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(topS.x, topS.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(botE.x, botE.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();

  // Crisp 1px outer silhouette
  ctx.strokeStyle = colors.edge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(topN.x, topN.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(botE.x, botE.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.lineTo(botW.x, botW.y);
  ctx.lineTo(topW.x, topW.y);
  ctx.closePath();
  ctx.stroke();

  // Top front ridge highlight
  ctx.strokeStyle = colors.topAccent ?? 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = colors.topAccent ? 1.5 : 1;
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.stroke();

  // Front vertical crease
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(topS.x, topS.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.stroke();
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

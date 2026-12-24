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
  pixel: 'Pixelify Sans',
  mono: 'JetBrains Mono',
  sans: 'Inter',
} as const;

/**
 * Authentic Mojang / Minecraft Launcher & OreUI Dark Palette
 * - Zero rounded corners (0px sharp pixel geometry)
 * - Uniform neutral deepslate/obsidian borders (no rainbow neon stripes)
 * - Single brand accent (#F0C14B) + authentic in-game pixel icon colors
 */
export const ORE = {
  bg: '#141418',
  surface: '#1C1C22',
  surfaceRaised: '#25252D',
  surfaceRecessed: '#16161B',

  borderDark: '#0A0A0D',
  bevelLight: '#2E2E38',
  bevelShadow: '#111116',
  grooveDark: '#0E0E12',
  grooveLight: '#282832',

  // Single server brand accent (TeSMP Gold)
  accent: '#F0C14B',
  accentLight: '#F8DF95',
  accentBg: '#2A2416',
  accentBorder: '#574823',

  // Typography hierarchy
  textPrimary: '#FFFFFF',
  textSecondary: '#D6D6DF',
  textLabel: '#9A9AA6',
  textDim: '#71717E',
  textShadow: '#09090C',

  // Restrained semantic states (Minecraft XP green / Redstone muted red / Gold)
  online: '#52C466',
  onlineShine: '#8CE69B',
  onlineBg: '#17291C',
  onlineBorder: '#2C5636',

  danger: '#E06C75',
  dangerBg: '#2B181B',
  dangerBorder: '#5A2C32',

  warning: '#E5B552',
  warningBg: '#2A2315',
  warningBorder: '#574520',

  xpTrack: '#121216',
} as const;

export function ensureFontsRegistered(): void {
  if (fontsInitialized) return;
  fontsInitialized = true;

  const fontFiles: Array<[string, string]> = [
    ['PixelifySans-Regular.ttf', FONTS.pixel],
    ['PixelifySans-SemiBold.ttf', FONTS.pixel],
    ['PixelifySans-Bold.ttf', FONTS.pixel],
    ['JetBrainsMono-Regular.ttf', FONTS.mono],
    ['JetBrainsMono-Medium.ttf', FONTS.mono],
    ['JetBrainsMono-SemiBold.ttf', FONTS.mono],
    ['JetBrainsMono-Bold.ttf', FONTS.mono],
    ['Inter-Regular.ttf', FONTS.sans],
    ['Inter-Medium.ttf', FONTS.sans],
    ['Inter-SemiBold.ttf', FONTS.sans],
    ['Inter-Bold.ttf', FONTS.sans],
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
  ctx.imageSmoothingEnabled = false;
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

export function measureSpacedText(
  ctx: SKRSContext2D,
  text: string,
  letterSpacing: number
): number {
  if (!text) return 0;
  if (letterSpacing === 0) return ctx.measureText(text).width;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += letterSpacing;
  }
  return total;
}

export function drawText(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  options: {
    shadow?: number;
    letterSpacing?: number;
    align?: 'left' | 'right' | 'center';
  } = {}
): void {
  const { shadow = 1, letterSpacing = 0, align = 'left' } = options;

  if (letterSpacing === 0) {
    ctx.textAlign = align;
    if (shadow > 0) {
      ctx.fillStyle = ORE.textShadow;
      ctx.fillText(text, Math.round(x) + shadow, Math.round(y) + shadow);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y));
    return;
  }

  const totalW = measureSpacedText(ctx, text, letterSpacing);
  let startX = x;
  if (align === 'right') startX = x - totalW;
  else if (align === 'center') startX = x - totalW / 2;

  ctx.textAlign = 'left';
  let cx = Math.round(startX);
  const ry = Math.round(y);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (shadow > 0) {
      ctx.fillStyle = ORE.textShadow;
      ctx.fillText(ch, cx + shadow, ry + shadow);
    }
    ctx.fillStyle = color;
    ctx.fillText(ch, cx, ry);
    cx += Math.round(ctx.measureText(ch).width + letterSpacing);
  }
}

export function truncateTextToWidth(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number,
  letterSpacing = 0
): string {
  if (measureSpacedText(ctx, text, letterSpacing) <= maxWidth) return text;
  let result = text;
  while (
    result.length > 1 &&
    measureSpacedText(ctx, `${result}...`, letterSpacing) > maxWidth
  ) {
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

/**
 * 0px sharp-corner OreUI outer frame (deepslate obsidian base, subtle 2px pixel bevel).
 * Zero decorative corner dots, zero floating particles, zero brick spam.
 */
export function drawOreBase(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  // 2px dark outer pixel border
  ctx.fillStyle = ORE.borderDark;
  ctx.fillRect(0, 0, width, height);

  // Main obsidian canvas fill
  ctx.fillStyle = ORE.bg;
  ctx.fillRect(2, 2, width - 4, height - 4);

  // Subtle 2px OreUI top/left highlight & bottom/right shadow
  ctx.fillStyle = '#24242D';
  ctx.fillRect(2, 2, width - 4, 2);
  ctx.fillRect(2, 2, 2, height - 4);

  ctx.fillStyle = '#0D0D11';
  ctx.fillRect(2, height - 4, width - 4, 2);
  ctx.fillRect(width - 4, 2, 2, height - 4);
}

/**
 * 0px sharp-corner OreUI panel with subtle 2px tactile Minecraft bevel.
 * Always uniform neutral deepslate/obsidian — NO rainbow side/top stripes.
 */
export function drawOrePanel(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    fill?: string;
    recessed?: boolean;
  } = {}
): void {
  const { fill = ORE.surface, recessed = false } = options;

  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);

  // 2px crisp dark pixel outline
  ctx.fillStyle = ORE.borderDark;
  ctx.fillRect(rx, ry, rw, rh);

  // Panel fill
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

  // 2px OreUI top/left & bottom/right pixel bevel
  ctx.fillStyle = recessed ? ORE.bevelShadow : ORE.bevelLight;
  ctx.fillRect(rx + 2, ry + 2, rw - 4, 2);
  ctx.fillRect(rx + 2, ry + 2, 2, rh - 4);

  ctx.fillStyle = recessed ? '#262630' : ORE.bevelShadow;
  ctx.fillRect(rx + 2, ry + rh - 4, rw - 4, 2);
  ctx.fillRect(rx + rw - 4, ry + 2, 2, rh - 4);
}

/**
 * 2px Minecraft etched groove divider (1px dark + 1px subtle highlight).
 */
export function drawOreGrooveH(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  ctx.fillStyle = ORE.grooveDark;
  ctx.fillRect(rx, ry, rw, 1);
  ctx.fillStyle = ORE.grooveLight;
  ctx.fillRect(rx, ry + 1, rw, 1);
}

export function drawOreGrooveV(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  h: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rh = Math.round(h);
  ctx.fillStyle = ORE.grooveDark;
  ctx.fillRect(rx, ry, 1, rh);
  ctx.fillStyle = ORE.grooveLight;
  ctx.fillRect(rx + 1, ry, 1, rh);
}

/**
 * 0px sharp-corner flat OreUI tag/badge (no glow, no heavy drop shadow).
 */
export function drawOreBadge(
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
  } = {}
): number {
  const {
    fill = ORE.surfaceRaised,
    border = '#353542',
    textColor = ORE.textSecondary,
    dotColor,
    height = 26,
  } = options;

  ctx.font = `600 12px "${FONTS.mono}", monospace`;
  const letterSpacing = 0.8;
  const textW = Math.ceil(measureSpacedText(ctx, text, letterSpacing));
  const padX = 10;
  const dotSpace = dotColor ? 14 : 0;
  const totalW = padX * 2 + dotSpace + textW;

  const rx = Math.round(x);
  const ry = Math.round(y);

  // 2px crisp sharp border + flat fill
  ctx.fillStyle = border;
  ctx.fillRect(rx, ry, totalW, height);
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, totalW - 4, height - 4);

  const midY = ry + Math.floor(height / 2);
  if (dotColor) {
    ctx.fillStyle = dotColor;
    ctx.fillRect(rx + padX, midY - 3, 6, 6);
  }

  ctx.textBaseline = 'middle';
  drawText(ctx, text, rx + padX + dotSpace, midY + 1, textColor, {
    shadow: 1,
    letterSpacing,
    align: 'left',
  });

  return totalW;
}

/**
 * Clean, thin, sharp 0px Minecraft XP-inspired progress bar.
 * Classic dark pixel outline + flat fill + subtle 2px top pixel highlight + light ticks.
 */
export function drawOreXpBar(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  options: {
    fillColor?: string;
    shineColor?: string;
    remainderColor?: string;
    ticks?: number;
  } = {}
): void {
  const {
    fillColor = ORE.online,
    shineColor = ORE.onlineShine,
    remainderColor = ORE.xpTrack,
    ticks = 5,
  } = options;

  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const clamped = Math.max(0, Math.min(1, ratio));

  // 2px dark outline
  ctx.fillStyle = ORE.borderDark;
  ctx.fillRect(rx, ry, rw, rh);

  // Recessed track
  ctx.fillStyle = remainderColor;
  ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

  const innerW = rw - 4;
  const innerH = rh - 4;
  const fillW = Math.round(innerW * clamped);

  if (fillW > 0) {
    ctx.fillStyle = fillColor;
    ctx.fillRect(rx + 2, ry + 2, fillW, innerH);
    if (innerH >= 4) {
      ctx.fillStyle = shineColor;
      ctx.fillRect(rx + 2, ry + 2, fillW, 2);
    }
  }

  // Subtle Minecraft XP tick marks
  if (ticks > 1) {
    ctx.fillStyle = 'rgba(10, 10, 13, 0.72)';
    for (let i = 1; i < ticks; i++) {
      const tx = rx + Math.round((rw * i) / ticks);
      ctx.fillRect(tx, ry + 2, 2, innerH);
    }
  }
}

/**
 * Clean OreUI card header — NO eyebrow/kicker text above heading (respects craft floor).
 * Features authentic pixel-art icon directly on background + crisp Pixelify Sans title + TESMP.NET mark.
 */
export function drawOreHeader(
  ctx: SKRSContext2D,
  width: number,
  options: {
    title: string;
    subtitle?: string;
    icon?: PixelSprite;
    badge?: {
      text: string;
      fill?: string;
      border?: string;
      textColor?: string;
      dotColor?: string;
    };
    brandText?: string;
  }
): number {
  const padX = 32;
  const topY = 26;
  const brandText = options.brandText ?? 'TESMP.NET';

  // Brand mark top-right (single server accent, crisp pixel font, NO box)
  ctx.font = `700 18px "${FONTS.pixel}", sans-serif`;
  ctx.textBaseline = 'top';
  drawText(ctx, brandText, width - padX, topY + 8, ORE.accent, {
    shadow: 2,
    letterSpacing: 1.5,
    align: 'right',
  });
  const brandW = Math.ceil(measureSpacedText(ctx, brandText, 1.5));

  // Optional pixel icon directly on surface (NO box)
  let titleX = padX;
  if (options.icon) {
    drawPixelSprite(
      ctx,
      options.icon.grid,
      options.icon.palette,
      padX,
      topY + 4,
      4
    );
    titleX += 44;
  }

  // Main title in Pixelify Sans with generous letter-spacing + 2px pixel shadow
  ctx.font = `700 34px "${FONTS.pixel}", sans-serif`;
  ctx.textBaseline = 'top';
  const badgeReserve = options.badge ? 170 : 0;
  const maxTitleW = width - titleX - padX - brandW - 24 - badgeReserve;
  const renderedTitle = truncateTextToWidth(ctx, options.title, maxTitleW, 1.2);
  drawText(ctx, renderedTitle, titleX, topY, ORE.textPrimary, {
    shadow: 2,
    letterSpacing: 1.2,
    align: 'left',
  });

  // Inline semantic status badge right next to title if provided
  if (options.badge) {
    const titleW = Math.ceil(measureSpacedText(ctx, renderedTitle, 1.2));
    drawOreBadge(ctx, titleX + titleW + 16, topY + 6, options.badge.text, {
      fill: options.badge.fill,
      border: options.badge.border,
      textColor: options.badge.textColor,
      dotColor: options.badge.dotColor,
      height: 26,
    });
  }

  let cursorY = topY + 42;
  if (options.subtitle) {
    ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
    ctx.textBaseline = 'top';
    drawText(
      ctx,
      truncateTextToWidth(ctx, options.subtitle, width - padX * 2),
      padX,
      cursorY,
      ORE.textLabel,
      { shadow: 1 }
    );
    cursorY += 24;
  }

  const grooveY = cursorY + 10;
  drawOreGrooveH(ctx, padX, grooveY, width - padX * 2);

  return grooveY + 20;
}

/**
 * Clean flat bottom metadata strip (NO heavy enclosing box, just a 2px groove divider).
 */
export function drawOreFooter(
  ctx: SKRSContext2D,
  width: number,
  height: number,
  leftText: string,
  rightText: string,
  rightColor: string = ORE.textLabel
): void {
  const padX = 32;
  const grooveY = height - 48;
  drawOreGrooveH(ctx, padX, grooveY, width - padX * 2);

  const midY = grooveY + 24;
  ctx.textBaseline = 'middle';

  ctx.font = `500 13px "${FONTS.mono}", monospace`;
  drawText(ctx, leftText, padX, midY, ORE.textLabel, {
    shadow: 1,
    letterSpacing: 0.3,
    align: 'left',
  });

  drawText(ctx, rightText, width - padX, midY, rightColor, {
    shadow: 1,
    letterSpacing: 0.4,
    align: 'right',
  });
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
  const rx = Math.round(x);
  const ry = Math.round(y);
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(
        rx + col * pixelSize,
        ry + row * pixelSize,
        pixelSize,
        pixelSize
      );
    }
  }
}

/**
 * Authentic Minecraft stone-brick isometric 2:1 podium block.
 * Clean deepslate stone tones, subtle pixel tile seams, single restrained accent rim.
 * Zero radial glow halos, zero floating particles.
 */
export function drawOreIsometricBlock(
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
    outline: string;
    rimAccent?: string;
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

  // Subtle carved stone tile lines on top face
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.20)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(topN.x + (topE.x - topN.x) * t, topN.y + (topE.y - topN.y) * t);
    ctx.lineTo(topW.x + (topS.x - topW.x) * t, topW.y + (topS.y - topW.y) * t);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topN.x + (topW.x - topN.x) * t, topN.y + (topW.y - topN.y) * t);
    ctx.lineTo(topE.x + (topS.x - topE.x) * t, topE.y + (topS.y - topE.y) * t);
    ctx.stroke();
  }
  ctx.restore();

  // Left face
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.lineTo(botW.x, botW.y);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();

  // Right face (darker shaded side)
  ctx.beginPath();
  ctx.moveTo(topS.x, topS.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(botE.x, botE.y);
  ctx.lineTo(botS.x, botS.y);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();

  // Stone-brick horizontal mortar seam
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1.5;
  const midH = Math.floor(height * 0.52);
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y + midH);
  ctx.lineTo(topS.x, topS.y + midH);
  ctx.lineTo(topE.x, topE.y + midH);
  ctx.stroke();

  // Optional restrained 4px gold rim on upper tier
  if (colors.rimAccent) {
    const rimH = 4;
    ctx.beginPath();
    ctx.moveTo(topW.x, topW.y);
    ctx.lineTo(topS.x, topS.y);
    ctx.lineTo(topS.x, topS.y + rimH);
    ctx.lineTo(topW.x, topW.y + rimH);
    ctx.closePath();
    ctx.fillStyle = colors.rimAccent;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(topS.x, topS.y);
    ctx.lineTo(topE.x, topE.y);
    ctx.lineTo(topE.x, topE.y + rimH);
    ctx.lineTo(topS.x, topS.y + rimH);
    ctx.closePath();
    ctx.fillStyle = colors.rimAccent;
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Crisp 2px pixel outline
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

  // Subtle ridge highlights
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

/**
 * Authentic Minecraft pixel-art game icons — drawn directly on surfaces (NO enclosing boxes).
 */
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
    palette: { D: '#4DE5DC', L: '#A7F9F4', G: '#E2B446', B: '#8A5B30' },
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
    palette: { W: '#E0E0E6', G: '#9B9BA6', D: '#1A1A20' },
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
    palette: { Y: '#F0C14B', L: '#FFF0B8' },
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
    palette: { G: '#E2B446', D: '#1D2230', B: '#5CA6E8', Y: '#F8DF95' },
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
    palette: { G: '#49B55B', L: '#75D985', B: '#111417' },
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
    palette: { D: '#4DE5DC', L: '#B4FAF5', B: '#8A5B30' },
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
    palette: { G: '#52B85E', L: '#7AD985', D: '#8C5B39', B: '#694227' },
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
    palette: { R: '#8E2929', D: '#5D1919', L: '#C84B4B', O: '#D97B3E' },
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
    palette: { C: '#4BBCE0', L: '#8EDDF5', W: '#E6F9FF', D: '#383A47', B: '#1E2028' },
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
    palette: { Y: '#F0C14B', L: '#FFF0B8', R: '#D64F58', G: '#AD8326' },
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
    palette: { G: '#C9962B', Y: '#F6D872' },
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
    palette: { P: '#9E6CE0', L: '#CCA8F5', W: '#F4ECFF' },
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
    palette: { G: '#3BA854', L: '#6CE085', W: '#DCFCE4', D: '#226632' },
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
    palette: { B: '#7A4326', W: '#EDE4CC', G: '#E2B446' },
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
    palette: { B: '#9497A6', S: '#3A3D4A', R: '#C75058' },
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
    palette: { L: '#9194A3', D: '#515463', B: '#262833' },
  },
};

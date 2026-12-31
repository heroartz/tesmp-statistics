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

/**
 * Base pixel unit U = 4 px (distinct 4 px Minecraft inventory bevels).
 */
export const U = 4;
export const px = (units: number): number => units * U;

export const CARD_WIDTH = 1080; // 270 * U

export const FONT_FAMILY = 'Monocraft';

/**
 * Integer-multiple Monocraft font sizes (multiples of U = 4 px).
 */
export const FONT_SIZE = {
  hero: px(11),  // 44 px (username, PvP big numbers, card titles)
  value: px(7),  // 28 px (world stats, medium values)
  label: px(5),  // 20 px (labels, badges, footer, body)
} as const;

/**
 * Minecraft In-Game Inventory Palette.
 * Gold (#FFAA00) is strictly reserved for logo (tesmp.net) and rank.
 * Green (#55FF55) and Red (#FF5555) for semantic states (online, KDR >= 1 / < 1, allowed / banned).
 */
export const MC = {
  bg: '#1D1D21',
  panel: '#2B2B30',
  slotBg: '#1D1D21',
  bevelLight: '#4A4A52',
  bevelDark: '#0E0E10',
  text: '#FFFFFF',
  textSecondary: '#AAAAAA',
  gold: '#FFAA00',
  goldBg: '#2B2416',
  green: '#55FF55',
  greenBg: '#1A2C1D',
  red: '#FF5555',
  redBg: '#2E1A1D',
} as const;

export function ensureFontsRegistered(): void {
  if (fontsInitialized) return;
  fontsInitialized = true;

  const files = ['Monocraft.ttf', 'Monocraft-Bold.ttf'];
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

export function setMcFont(
  ctx: SKRSContext2D,
  size: number,
  weight: 400 | 700 = 400
): void {
  ctx.font = `${weight} ${size}px "${FONT_FAMILY}"`;
}

/**
 * Hard Minecraft pixel drop shadow (no blur).
 */
export function drawMcText(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  y: number,
  color: string = MC.text,
  align: 'left' | 'right' | 'center' = 'left',
  shadowOffset = 2
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.textAlign = align;
  if (shadowOffset > 0) {
    ctx.fillStyle = MC.bevelDark;
    ctx.fillText(text, rx + shadowOffset, ry + shadowOffset);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, rx, ry);
}

export function drawBackground(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  ctx.fillStyle = MC.bg;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Raised Minecraft inventory panel with distinct 4 px bevel:
 * top & left light (#4A4A52), bottom & right dark (#0E0E10), sharp 0 px corners.
 */
export function drawBevelPanel(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string = MC.panel
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const b = U; // 4 px

  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);

  // Top & Left highlight (4 px)
  ctx.fillStyle = MC.bevelLight;
  ctx.fillRect(rx, ry, rw - b, b);
  ctx.fillRect(rx, ry, b, rh - b);

  // Bottom & Right shadow (4 px)
  ctx.fillStyle = MC.bevelDark;
  ctx.fillRect(rx + b, ry + rh - b, rw - b, b);
  ctx.fillRect(rx + rw - b, ry + b, b, rh - b);

  // Neutral transition corners
  ctx.fillStyle = fill;
  ctx.fillRect(rx + rw - b, ry, b, b);
  ctx.fillRect(rx, ry + rh - b, b, b);
}

/**
 * Recessed Minecraft inventory slot square for icons:
 * top & left dark (#0E0E10), bottom & right light (#4A4A52), inner fill #1D1D21.
 */
export function drawInventorySlot(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  size: number,
  bevel = U
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const s = Math.round(size);

  ctx.fillStyle = MC.slotBg;
  ctx.fillRect(rx, ry, s, s);

  // Top & Left recessed dark bevel
  ctx.fillStyle = MC.bevelDark;
  ctx.fillRect(rx, ry, s - bevel, bevel);
  ctx.fillRect(rx, ry, bevel, s - bevel);

  // Bottom & Right recessed light bevel
  ctx.fillStyle = MC.bevelLight;
  ctx.fillRect(rx + bevel, ry + s - bevel, s - bevel, bevel);
  ctx.fillRect(rx + s - bevel, ry + bevel, bevel, s - bevel);

  // Corner transition pixels
  ctx.fillStyle = MC.panel;
  ctx.fillRect(rx + s - bevel, ry, bevel, bevel);
  ctx.fillRect(rx, ry + s - bevel, bevel, bevel);
}

/**
 * Sharp 0px Minecraft badge with crisp 2px border (flat, zero blur/glow).
 */
export function drawMcBadge(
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
    fill = MC.panel,
    border = MC.bevelLight,
    textColor = MC.text,
    dotColor,
    height = 36,
  } = options;

  setMcFont(ctx, FONT_SIZE.label, 700);
  const textW = Math.ceil(ctx.measureText(text).width);
  const padX = 12;
  const dotSpace = dotColor ? 16 : 0;
  const totalW = padX * 2 + dotSpace + textW;

  const rx = Math.round(x);
  const ry = Math.round(y);

  ctx.fillStyle = border;
  ctx.fillRect(rx, ry, totalW, height);
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, totalW - 4, height - 4);

  const midY = ry + Math.floor(height / 2);
  if (dotColor) {
    ctx.fillStyle = dotColor;
    ctx.fillRect(rx + padX, midY - 4, 8, 8);
  }

  ctx.textBaseline = 'middle';
  drawMcText(ctx, text, rx + padX + dotSpace, midY + 1, textColor, 'left', 2);

  return totalW;
}

/**
 * Draws a crisp 2-step pixel-block isometric stone pedestal with ZERO soft shadows or ellipses.
 * Every edge and pixel brick facet is razor-sharp.
 */
function drawPixelIsometricSlab(
  ctx: SKRSContext2D,
  cx: number,
  topY: number,
  halfW: number,
  halfD: number,
  height: number,
  colors: {
    top: string;
    topSeam: string;
    left: string;
    right: string;
    outline: string;
    topHighlight: string;
  }
): void {
  const N = { x: cx, y: topY - halfD };
  const E = { x: cx + halfW, y: topY };
  const S = { x: cx, y: topY + halfD };
  const W = { x: cx - halfW, y: topY };
  const bE = { x: E.x, y: E.y + height };
  const bS = { x: S.x, y: S.y + height };
  const bW = { x: W.x, y: W.y + height };

  // Top face
  ctx.beginPath();
  ctx.moveTo(N.x, N.y);
  ctx.lineTo(E.x, E.y);
  ctx.lineTo(S.x, S.y);
  ctx.lineTo(W.x, W.y);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();

  // Sharp stone-block grid seams on top face
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = colors.topSeam;
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(N.x + (E.x - N.x) * t, N.y + (E.y - N.y) * t);
    ctx.lineTo(W.x + (S.x - W.x) * t, W.y + (S.y - W.y) * t);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(N.x + (W.x - N.x) * t, N.y + (W.y - N.y) * t);
    ctx.lineTo(E.x + (S.x - E.x) * t, E.y + (S.y - E.y) * t);
    ctx.stroke();
  }
  ctx.restore();

  // Left face
  ctx.beginPath();
  ctx.moveTo(W.x, W.y);
  ctx.lineTo(S.x, S.y);
  ctx.lineTo(bS.x, bS.y);
  ctx.lineTo(bW.x, bW.y);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();

  // Right face (darker side)
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.lineTo(E.x, E.y);
  ctx.lineTo(bE.x, bE.y);
  ctx.lineTo(bS.x, bS.y);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();

  // Stone-brick mortar seam across sides
  const midH = Math.floor(height / 2);
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W.x, W.y + midH);
  ctx.lineTo(S.x, S.y + midH);
  ctx.lineTo(E.x, E.y + midH);
  ctx.stroke();

  // Crisp top front highlight ridge (Minecraft stone bevel)
  ctx.strokeStyle = colors.topHighlight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W.x + 2, W.y);
  ctx.lineTo(S.x, S.y - 1);
  ctx.lineTo(E.x - 2, E.y);
  ctx.stroke();

  // Crisp 2px dark outer outline
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(N.x, N.y);
  ctx.lineTo(E.x, E.y);
  ctx.lineTo(bE.x, bE.y);
  ctx.lineTo(bS.x, bS.y);
  ctx.lineTo(bW.x, bW.y);
  ctx.lineTo(W.x, W.y);
  ctx.closePath();
  ctx.stroke();

  // Front vertical edge
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.lineTo(bS.x, bS.y);
  ctx.stroke();
}

export function drawTwoStepPixelPodium(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  scale = 1
): void {
  // Step 1 (lower wider stone-brick block, zero soft shadow!)
  drawPixelIsometricSlab(
    ctx,
    cx,
    topCy + Math.round(32 * scale),
    Math.round(112 * scale),
    Math.round(56 * scale),
    Math.round(28 * scale),
    {
      top: '#34343B',
      topSeam: '#232329',
      left: '#26262C',
      right: '#1A1A1F',
      outline: MC.bevelDark,
      topHighlight: '#4A4A52',
    }
  );

  // Step 2 (upper carved stone pedestal block, zero soft shadow!)
  drawPixelIsometricSlab(
    ctx,
    cx,
    topCy,
    Math.round(80 * scale),
    Math.round(40 * scale),
    Math.round(32 * scale),
    {
      top: '#42424B',
      topSeam: '#2E2E36',
      left: '#32323A',
      right: '#222228',
      outline: MC.bevelDark,
      topHighlight: '#5A5A66',
    }
  );
}

export function formatInt(n: number): string {
  return Math.round(n).toLocaleString('tr-TR');
}

export function formatDecimal(n: number, digits = 2): string {
  return n.toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/**
 * Exact duration format: "4g 12sa 28dk" (or "19sa 58dk" / "28dk" when higher units are 0).
 */
export function formatPlaytime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);

  if (days > 0) return `${formatInt(days)}g ${hours}sa ${minutes}dk`;
  if (hours > 0) return `${hours}sa ${minutes}dk`;
  return `${minutes}dk`;
}

export function formatDateTr(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Bilinmiyor';
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTr(input: string | number): string {
  const ms = typeof input === 'number' ? input : Date.parse(input);
  if (Number.isNaN(ms)) return 'bilinmiyor';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dakika önce`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} saat önce`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} gün önce`;
  return formatDateTr(new Date(ms).toISOString());
}

export function formatMoney(moneyMinor: number): string {
  const dollars = moneyMinor / 100;
  if (Math.abs(dollars) >= 1_000) {
    return `${Math.round(dollars).toLocaleString('tr-TR')}$`;
  }
  const hasFraction = Math.abs(dollars - Math.round(dollars)) > 0.001;
  return `${dollars.toLocaleString('tr-TR', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}$`;
}

export function formatTry(amount: number): string {
  return `${amount.toLocaleString('tr-TR')} ₺`;
}

export function truncateText(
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
    if (!trimmed) continue;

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
            ? truncateText(ctx, word, maxWidth)
            : word;
      }
    }
    if (current) lines.push(current);
  }

  if (maxLines && lines.length > maxLines) {
    const sliced = lines.slice(0, maxLines);
    sliced[maxLines - 1] = truncateText(
      ctx,
      sliced[maxLines - 1].replace(/\.*$/, ''),
      maxWidth
    );
    return sliced;
  }

  return lines;
}

export interface Sprite16 {
  grid: string[]; // 16x16
  palette: Record<string, string>;
}

export function drawSprite16(
  ctx: SKRSContext2D,
  sprite: Sprite16,
  x: number,
  y: number,
  scale = 2
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  for (let row = 0; row < 16; row++) {
    const line = sprite.grid[row];
    if (!line) continue;
    for (let col = 0; col < 16; col++) {
      const ch = line[col];
      const color = sprite.palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(rx + col * scale, ry + row * scale, scale, scale);
    }
  }
}

/**
 * Draws a recessed Minecraft inventory slot with a centered 16x16 pixelated icon inside.
 */
export function drawSlotWithIcon(
  ctx: SKRSContext2D,
  sprite: Sprite16,
  x: number,
  y: number,
  slotSize: number,
  iconScale: number
): void {
  drawInventorySlot(ctx, x, y, slotSize, U);
  const iconPx = 16 * iconScale;
  const offset = Math.floor((slotSize - iconPx) / 2);
  drawSprite16(ctx, sprite, x + offset, y + offset, iconScale);
}

export function drawHeader(
  ctx: SKRSContext2D,
  width: number,
  options: {
    title: string;
    subtitle?: string;
    subtitleColor?: string;
    brand?: string;
  }
): number {
  const pad = px(6); // 24 px
  const topY = px(6); // 24 px
  const brand = options.brand ?? 'tesmp.net';

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, width - pad, topY + 8, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  const maxTitleW = width - pad * 2 - brandW - 24;
  drawMcText(
    ctx,
    truncateText(ctx, options.title, maxTitleW),
    pad,
    topY,
    MC.text,
    'left',
    3
  );

  let nextY = topY + FONT_SIZE.hero + pad;
  if (options.subtitle) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(
      ctx,
      truncateText(ctx, options.subtitle, width - pad * 2),
      pad,
      topY + FONT_SIZE.hero + 8,
      options.subtitleColor ?? MC.textSecondary,
      'left',
      2
    );
    nextY = topY + FONT_SIZE.hero + 8 + FONT_SIZE.label + pad;
  }

  return nextY;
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

export const ICONS_16: Record<string, Sprite16> = {
  sword: {
    grid: [
      '.............DDD',
      '............DDLD',
      '...........DDLDD',
      '..........DDLDD.',
      '.........DDLDD..',
      '........DDLDD...',
      '.......DDLDD....',
      '..OO..DDLDD.....',
      '..OGODDLDD......',
      '...OGGLDD.......',
      '....OGGD........',
      '...B.OGGO.......',
      '..B...OGGO......',
      '.B.....OO.......',
      'BB..............',
      'BB..............',
    ],
    palette: {
      D: '#3CD0C9',
      L: '#A4FAF5',
      O: '#0E0E10',
      G: '#FFAA00',
      B: '#896727',
    },
  },
  skull: {
    grid: [
      '....OOOOOOOO....',
      '...OWWWWWWWWO...',
      '..OWWWWWWWWWWO..',
      '..OWWWWWWWWWWO..',
      '..OWWWWWWWWWWO..',
      '..OWWWWWWWWWWO..',
      '..OWOOOWWOOOWO..',
      '..OWOOOWWOOOWO..',
      '..OWOOOWWOOOWO..',
      '..OWWWWWWWWWWO..',
      '..OWWWWOOWWWWO..',
      '...OWWWWWWWWO...',
      '...OWGWGWGWGO...',
      '...OWWWWWWWWO...',
      '....OOOOOOOO....',
      '................',
    ],
    palette: { O: '#0E0E10', W: '#E3E3E3', G: '#9E9E9E' },
  },
  star: {
    grid: [
      '.......OO.......',
      '......OYYO......',
      '......OYYO......',
      '.....OYYYYO.....',
      '.....OYLLYO.....',
      '.OOOOOYLLYOoooo.',
      'OYYYYYYLLYYYYYYO',
      '.OYYYYLLLLYYYYO.',
      '..OYYYLLLLYYYO..',
      '...OYYLLLLYYO...',
      '...OYYYYYYYYO...',
      '..OYYYYOOYYYYO..',
      '..OYYYO..OYYYO..',
      '.OYYYO....OYYYO.',
      '.OOOO......OOOO.',
      '................',
    ],
    palette: { O: '#0E0E10', o: '#0E0E10', Y: '#FFAA00', L: '#FFF0A0' },
  },
  clock: {
    grid: [
      '....OOOOOOOO....',
      '..OOGGGGGGGGOO..',
      '.OGGYYYYYYYYGGO.',
      '.OGYDDDDDDDDYGO.',
      'OGYDDDBBBBDDDYGO',
      'OGYDDBBBBBBDDYGO',
      'OGYDDDBBYBDDDYGO',
      'OGYDDDDDYYDDDYGO',
      'OGYDDDDDYYYDDYGO',
      'OGYDDDDDDDDDDYGO',
      'OGYDDDDDDDDDDYGO',
      'OGYDDDDDDDDDDYGO',
      '.OGYDDDDDDDDYGO.',
      '.OGGYYYYYYYYGGO.',
      '..OOGGGGGGGGOO..',
      '....OOOOOOOO....',
    ],
    palette: {
      O: '#0E0E10',
      G: '#B87A00',
      Y: '#FFAA00',
      D: '#1D1D21',
      B: '#5599FF',
    },
  },
  creeper: {
    grid: [
      'OOOOOOOOOOOOOOOO',
      'OGGGGGGGGGGGGGGO',
      'OGLLGGLGGGGGLGGO',
      'OGGGGGGGGGGGGGGO',
      'OGGOOOOGGOOOOGGO',
      'OGGOOOOGGOOOOGGO',
      'OGGOOOOGGOOOOGGO',
      'OGGGGGGOOGGGGGGO',
      'OGGGGGOOOOGGGGGO',
      'OGGGGGOOOOGGGGGO',
      'OGGGGGOOOOGGGGGO',
      'OGGGGGOOGOGGGGGO',
      'OGGGGGOOGOGGGGGO',
      'OGGLLGGGGGGLLGGO',
      'OGGGGGGGGGGGGGGO',
      'OOOOOOOOOOOOOOOO',
    ],
    palette: { O: '#0E0E10', G: '#47A036', L: '#74C960' },
  },
  pickaxe: {
    grid: [
      '....OOOOOOOO....',
      '..OODDDDDDDDOO..',
      '.ODDLDLLLLDLDDO.',
      '.ODDDDOOOODDDDO.',
      'ODDDDO.OB.ODDDDO',
      'ODDO...OBO..ODDO',
      '.OO...OBO....OO.',
      '.....OBO........',
      '....OBO.........',
      '...OBO..........',
      '..OBO...........',
      '.OBO............',
      'OBO.............',
      'OO..............',
      '................',
      '................',
    ],
    palette: { O: '#0E0E10', D: '#3CD0C9', L: '#A4FAF5', B: '#896727' },
  },
  grass: {
    grid: [
      'OOOOOOOOOOOOOOOO',
      'OGGGGGGGGGGGGGGO',
      'OGLLGGGLGGLGGGGO',
      'OGGGGGGGGGGGGGGO',
      'OGGDDGGGDDGDDGGO',
      'OGDDDDGDDDDDDDGO',
      'ODDDDDDDDDDDDDDO',
      'ODDBDDDDDDBDDDDO',
      'ODDDDDDDDDDDDDDO',
      'ODDDDBDDDDDBDDDO',
      'ODDDDDDDDDDDDDDO',
      'ODDBDDDDDDDDDDDO',
      'ODDDDDDDDBDDDDDO',
      'ODDDDDDDDDDDDDDO',
      'ODDBDDDDDDBDDDDO',
      'OOOOOOOOOOOOOOOO',
    ],
    palette: {
      O: '#0E0E10',
      G: '#5AA843',
      L: '#7CD15E',
      D: '#866043',
      B: '#5E412B',
    },
  },
  nether: {
    grid: [
      'OOOOOOOOOOOOOOOO',
      'ORRRRRRRRRRRRRRO',
      'ORRDDRRRRRRDRRRO',
      'ORRRLRRRRRDRRRRO',
      'ORRRRRRDRRRRRRRO',
      'ORDRRRLRRRRDRRRO',
      'ORRRRRRRRRRRRRRO',
      'ORRRDRRRRRRLLRRO',
      'ORRRRRRDDRRRRRRO',
      'ORRLRRRRRRDRRRRO',
      'ORRRRRRRRRRRRRRO',
      'ORRDRRRRLRRRRRRO',
      'ORRRRRRRRRDRRRRO',
      'ORRDDRRRRRRRRRRO',
      'ORRRRRRRRRRRRRRO',
      'OOOOOOOOOOOOOOOO',
    ],
    palette: { O: '#0E0E10', R: '#8A2B2B', D: '#5B1A1A', L: '#C24A4A' },
  },
  beacon: {
    grid: [
      'OOOOOOOOOOOOOOOO',
      'OCCCCCCCCCCCCCCO',
      'OCLLLLLLLLLLLLCO',
      'OCLCCCCCCCCCCLCO',
      'OCLCWWWWWWWWCLCO',
      'OCLCWWWWWWWWCLCO',
      'OCLCWWWWWWWWCLCO',
      'OCLCWWWWWWWWCLCO',
      'OCLCCCCCCCCCCLCO',
      'OCLLLLLLLLLLLLCO',
      'OCCCCCCCCCCCCCCO',
      'ODDDDDDDDDDDDDDO',
      'ODDBBBBBBBBBBDDO',
      'ODBBBBBBBBBBBBDO',
      'ODDDDDDDDDDDDDDO',
      'OOOOOOOOOOOOOOOO',
    ],
    palette: {
      O: '#0E0E10',
      C: '#49B8D4',
      L: '#8CE2F5',
      W: '#FFFFFF',
      D: '#3B3B45',
      B: '#1F1F26',
    },
  },
  emerald: {
    grid: [
      '.....OOOOOO.....',
      '....OGGGGGGO....',
      '...OGLLLLLLGO...',
      '..OGLLWWWWLLGO..',
      '..OGLWGGGGWLGO..',
      '..OGLWGGGGWLGO..',
      '..OGLWGGGGGLGO..',
      '..OGLGGGGGGLGO..',
      '..OGGGGGGGGGGO..',
      '..OGGDDDDDDGGO..',
      '..OGGDDDDDDGGO..',
      '...OGDDDDDDGO...',
      '....OGGGGGGO....',
      '.....OOOOOO.....',
      '................',
      '................',
    ],
    palette: {
      O: '#0E0E10',
      G: '#28A845',
      L: '#55FF55',
      W: '#DCFFE4',
      D: '#1A6E2D',
    },
  },
  crown: {
    grid: [
      '................',
      '................',
      '.OO....OO....OO.',
      'OYYO..OYYO..OYYO',
      'OYYO..OYYO..OYYO',
      'OYYYO.OYYO.OYYYO',
      'OYYYYOOYYOOYYYYO',
      'OYYYYYYYYYYYYYYO',
      'OYLYYRYYYYRYYLYO',
      'OYYYYYYYYYYYYYYO',
      'OGGGGGGGGGGGGGGO',
      'OGGGGGGGGGGGGGGO',
      'OOOOOOOOOOOOOOOO',
      '................',
      '................',
      '................',
    ],
    palette: {
      O: '#0E0E10',
      Y: '#FFAA00',
      L: '#FFF0A0',
      R: '#FF5555',
      G: '#B87A00',
    },
  },
  key: {
    grid: [
      '....OOOOOOOO....',
      '...OGYYYYYYGO...',
      '..OGYOOOOOOYGO..',
      '..OGYO....OYGO..',
      '..OGYO....OYGO..',
      '..OGYOOOOOOYGO..',
      '...OGYYYYYYGO...',
      '....OOOGGOOO....',
      '......OGGO......',
      '......OGGYYO....',
      '......OGGOOO....',
      '......OGGO......',
      '......OGGYYO....',
      '......OGGOOO....',
      '......OOOO......',
      '................',
    ],
    palette: { O: '#0E0E10', G: '#B87A00', Y: '#FFAA00' },
  },
  shard: {
    grid: [
      '.......OO.......',
      '......OPPO......',
      '.....OPLPO......',
      '....OPLLPO......',
      '...OPLWWLPO.....',
      '...OPLWWLPO.....',
      '..OPLWWWWLPO....',
      '..OPLWWLLLPO....',
      '..OPLLLLLPPO....',
      '...OPLLLPPO.....',
      '...OPPPPPPO.....',
      '....OPPPPO......',
      '.....OPPO.......',
      '......OO........',
      '................',
      '................',
    ],
    palette: { O: '#0E0E10', P: '#9E6CE0', L: '#CCA8F5', W: '#F4ECFF' },
  },
  book: {
    grid: [
      '..OOOOOOOOOOOO..',
      '.OBBBBBBBBBBBBO.',
      '.OBWWWWWWWWWWBO.',
      '.OBWBBBBBBBBWBO.',
      '.OBWWWWWWWWWWBO.',
      '.OBWBBBBBBBBWBO.',
      '.OBWWWWWWWWWWBO.',
      '.OBWBBBBBBBBWBO.',
      '.OBWWWWWWWWWWBO.',
      '.OBWWWWWWWWWWBO.',
      '.OBBBBBBBBBBBBO.',
      '.OBGGGGGGGGGGGO.',
      '.OBGGGGGGGGGGGO.',
      '..OOOOOOOOOOOO..',
      '................',
      '................',
    ],
    palette: { O: '#0E0E10', B: '#7A4326', W: '#EDE4CC', G: '#FFAA00' },
  },
  coin: {
    grid: [
      '....OOOOOOOO....',
      '..OOYYYYYYYYOO..',
      '.OYYLLLLLLLLYYO.',
      '.OYLGGGGGGGGYLO.',
      'OYLGYYYYYYYYGLYO',
      'OYLGYLLLLLLYGLYO',
      'OYLGYLYYYLYYGLYO',
      'OYLGYLYYYLYYGLYO',
      'OYLGYLYYYLYYGLYO',
      'OYLGYYYYYYYYGLYO',
      'OYLGGGGGGGGGGYLO',
      'OYLGGGGGGGGGGYLO',
      '.OYLGGGGGGGGYLO.',
      '.OYYYYYYYYYYYYO.',
      '..OOGGGGGGGGOO..',
      '....OOOOOOOO....',
    ],
    palette: { O: '#0E0E10', Y: '#FFAA00', L: '#FFF0A0', G: '#B87A00' },
  },
};

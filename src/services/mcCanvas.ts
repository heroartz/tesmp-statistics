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
 * Strict integer base pixel unit (Minecraft GUI Scale 3).
 * Every border, bevel, shadow, icon pixel, font size, and spacing is an exact multiple of U.
 */
export const U = 3;
export const px = (units: number): number => units * U;

export const CARD_WIDTH = px(360); // 1080 px

export const FONT_FAMILY = 'Monocraft';

/**
 * Maximum 3 font sizes across the entire design system (min 24 px at 1080 px width).
 */
export const FONT_SIZE = {
  title: px(16), // 48 px
  value: px(12), // 36 px
  label: px(8),  // 24 px
} as const;

/**
 * Exact Minecraft In-Game UI Palette (Inventory / Tooltip / Scoreboard).
 * No other UI colors allowed.
 */
export const MC = {
  bg: '#1D1D21',
  panel: '#2B2B30',
  bevelLight: '#4A4A52',
  bevelDark: '#0E0E10',
  text: '#FFFFFF',
  textSecondary: '#AAAAAA',
  gold: '#FFAA00',
  green: '#55FF55',
  red: '#FF5555',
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
 * Draws crisp Minecraft text with hard 1U right/bottom drop shadow, zero blur, zero letter-spacing.
 */
export function drawMcText(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  y: number,
  color: string = MC.text,
  align: 'left' | 'right' | 'center' = 'left'
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.textAlign = align;
  ctx.fillStyle = MC.bevelDark;
  ctx.fillText(text, rx + U, ry + U);
  ctx.fillStyle = color;
  ctx.fillText(text, rx, ry);
}

/**
 * Draws a flat #1D1D21 Minecraft background with 0px sharp corners.
 */
export function drawBackground(
  ctx: SKRSContext2D,
  width: number,
  height: number
): void {
  ctx.fillStyle = MC.bg;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draws a single-level Minecraft inventory panel:
 * top-left 1U bevelLight (#4A4A52), bottom-right 1U bevelDark (#0E0E10), fill #2B2B30.
 */
export function drawBevelPanel(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);

  // Fill
  ctx.fillStyle = MC.panel;
  ctx.fillRect(rx, ry, rw, rh);

  // Top & Left light bevel (1U)
  ctx.fillStyle = MC.bevelLight;
  ctx.fillRect(rx, ry, rw - U, U);
  ctx.fillRect(rx, ry, U, rh - U);

  // Bottom & Right dark bevel (1U)
  ctx.fillStyle = MC.bevelDark;
  ctx.fillRect(rx + U, ry + rh - U, rw - U, U);
  ctx.fillRect(rx + rw - U, ry + U, U, rh - U);

  // Corner neutral pixels (classic MC bevel transition)
  ctx.fillStyle = MC.panel;
  ctx.fillRect(rx + rw - U, ry, U, U);
  ctx.fillRect(rx, ry + rh - U, U, U);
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

export function formatPlaytime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);

  if (days > 0) return `${formatInt(days)}g ${hours}s`;
  if (hours > 0) return `${hours}s ${minutes}dk`;
  return `${minutes} dk`;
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
  return `${formatDecimal(moneyMinor / 100, 2)}$`;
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

/**
 * Uniform header directly on #1D1D21 canvas (no box, no divider line).
 * Returns the y coordinate where the first panel should begin.
 */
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
  const pad = px(10); // 30 px
  const topY = px(10); // 30 px
  const brand = options.brand ?? 'tesmp.net';

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, width - pad, topY + px(4), MC.gold, 'right');

  setMcFont(ctx, FONT_SIZE.title, 700);
  const maxTitleW = width - pad * 2 - brandW - px(8);
  drawMcText(
    ctx,
    truncateText(ctx, options.title, maxTitleW),
    pad,
    topY,
    MC.text,
    'left'
  );

  let nextY = topY + FONT_SIZE.title + px(6);
  if (options.subtitle) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(
      ctx,
      truncateText(ctx, options.subtitle, width - pad * 2),
      pad,
      topY + FONT_SIZE.title + px(3),
      options.subtitleColor ?? MC.textSecondary,
      'left'
    );
    nextY = topY + FONT_SIZE.title + px(3) + FONT_SIZE.label + px(8);
  }

  return nextY;
}

export interface Sprite16 {
  grid: string[]; // Exactly 16 rows x 16 cols
  palette: Record<string, string>;
}

/**
 * Draws a 16x16 pixel-art sprite scaled by integer factor `scale` (default U = 3 -> 48x48 px).
 */
export function drawSprite16(
  ctx: SKRSContext2D,
  sprite: Sprite16,
  x: number,
  y: number,
  scale: number = U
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
 * Uniform stat component used across all cards:
 * Left: 16x16 icon (48x48 px), Right: sentence-case label (24 px, #AAAAAA) + value underneath (36 px or 48 px).
 */
export function drawStatItem(
  ctx: SKRSContext2D,
  options: {
    x: number;
    y: number;
    maxWidth: number;
    icon: Sprite16;
    label: string;
    value: string;
    valueColor?: string;
    prominent?: boolean;
  }
): void {
  const {
    x,
    y,
    maxWidth,
    icon,
    label,
    value,
    valueColor = MC.text,
    prominent = false,
  } = options;

  const iconSize = 16 * U; // 48 px
  const iconOffsetY = prominent ? px(4) : px(3);
  drawSprite16(ctx, icon, x, y + iconOffsetY, U);

  const textX = x + iconSize + px(6); // 48 + 18 = 66 px
  const textMaxW = Math.max(px(20), maxWidth - iconSize - px(6));

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  drawMcText(ctx, truncateText(ctx, label, textMaxW), textX, y, MC.textSecondary);

  const valSize = prominent ? FONT_SIZE.title : FONT_SIZE.value;
  setMcFont(ctx, valSize, 700);
  const displayValue =
    ctx.measureText(value).width > textMaxW && prominent
      ? (() => {
          setMcFont(ctx, FONT_SIZE.value, 700);
          return truncateText(ctx, value, textMaxW);
        })()
      : truncateText(ctx, value, textMaxW);

  drawMcText(ctx, displayValue, textX, y + FONT_SIZE.label + px(2), valueColor);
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

// ============================================================================
// Genuine 16x16 Minecraft Pixel-Art Icons
// ============================================================================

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
    palette: {
      O: '#0E0E10',
      W: '#E3E3E3',
      G: '#9E9E9E',
    },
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
    palette: {
      O: '#0E0E10',
      o: '#0E0E10',
      Y: '#FFAA00',
      L: '#FFF0A0',
    },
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
    palette: {
      O: '#0E0E10',
      G: '#47A036',
      L: '#74C960',
    },
  },
  pickaxe: {
    grid: [
      '....OOOOOOOO....',
      '..OODDDDDDDDOO..',
      '.ODDLDLLLLDLDD0.',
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
    palette: {
      O: '#0E0E10',
      '0': '#0E0E10',
      D: '#3CD0C9',
      L: '#A4FAF5',
      B: '#896727',
    },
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
    palette: {
      O: '#0E0E10',
      R: '#8A2B2B',
      D: '#5B1A1A',
      L: '#C24A4A',
    },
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
    palette: {
      O: '#0E0E10',
      G: '#B87A00',
      Y: '#FFAA00',
    },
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
    palette: {
      O: '#0E0E10',
      P: '#9E6CE0',
      L: '#CCA8F5',
      W: '#F4ECFF',
    },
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
    palette: {
      O: '#0E0E10',
      B: '#7A4326',
      W: '#EDE4CC',
      G: '#FFAA00',
    },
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
    palette: {
      O: '#0E0E10',
      Y: '#FFAA00',
      L: '#FFF0A0',
      G: '#B87A00',
    },
  },
  signal5: {
    grid: [
      '.............GGG',
      '.............GGG',
      '.............GGG',
      '..........GGGGGG',
      '..........GG.GGG',
      '..........GG.GGG',
      '.......GG.GG.GGG',
      '.......GG.GG.GGG',
      '.......GG.GG.GGG',
      '....GG.GG.GG.GGG',
      '....GG.GG.GG.GGG',
      '....GG.GG.GG.GGG',
      '.GG.GG.GG.GG.GGG',
      '.GG.GG.GG.GG.GGG',
      '.GG.GG.GG.GG.GGG',
      '................',
    ],
    palette: { G: '#55FF55' },
  },
};

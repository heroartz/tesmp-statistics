import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GlobalFonts,
  createCanvas,
  loadImage,
  type Image,
  type SKRSContext2D,
} from '@napi-rs/canvas';
import {
  getPlayerBodyUrl,
  type TesmpPlayerProfile,
} from './tesmp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FONTS_DIR = resolve(__dirname, '..', '..', 'assets', 'fonts');

let fontsInitialized = false;
const FONT_FAMILY = 'Pixelify Sans';

function ensureFontsRegistered(): void {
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

interface RankTheme {
  label: string;
  bg: string;
  border: string;
  text: string;
  glow: string;
}

function getRankTheme(rank: string | null): RankTheme {
  const upper = (rank ?? '').trim().toLocaleUpperCase('tr-TR');
  if (upper.includes('KURUCU')) {
    return {
      label: rank ?? 'KURUCU',
      bg: '#47151b',
      border: '#ff5555',
      text: '#ff8a8a',
      glow: 'rgba(255, 85, 85, 0.22)',
    };
  }
  if (upper.includes('GELİŞTİRİCİ') || upper.includes('DEV')) {
    return {
      label: rank ?? 'GELİŞTİRİCİ',
      bg: '#103540',
      border: '#55ffff',
      text: '#88ffff',
      glow: 'rgba(85, 255, 255, 0.20)',
    };
  }
  if (upper.includes('ADMIN') || upper.includes('YÖNETİCİ') || upper.includes('MOD')) {
    return {
      label: rank ?? 'YETKİLİ',
      bg: '#3f1c2e',
      border: '#ff55ff',
      text: '#ffa6ff',
      glow: 'rgba(255, 85, 255, 0.20)',
    };
  }
  if (upper.includes('TE+')) {
    return {
      label: rank ?? 'TE+',
      bg: '#40320d',
      border: '#ffd23f',
      text: '#ffe57f',
      glow: 'rgba(255, 210, 63, 0.24)',
    };
  }
  if (upper.includes('VIP+')) {
    return {
      label: rank ?? 'VIP+',
      bg: '#321b47',
      border: '#c084fc',
      text: '#e9d5ff',
      glow: 'rgba(192, 132, 252, 0.22)',
    };
  }
  if (upper.includes('VIP')) {
    return {
      label: rank ?? 'VIP',
      bg: '#143822',
      border: '#55ff55',
      text: '#86efac',
      glow: 'rgba(85, 255, 85, 0.20)',
    };
  }
  return {
    label: rank || 'OYUNCU',
    bg: '#232632',
    border: '#6b7280',
    text: '#d1d5db',
    glow: 'rgba(255, 210, 63, 0.14)',
  };
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('tr-TR');
}

function formatPlaytime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);

  if (days > 0) return `${days}g ${hours}sa ${minutes}dk`;
  if (hours > 0) return `${hours}sa ${minutes}dk`;
  return `${minutes}dk`;
}

function formatDateTr(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Bilinmiyor';
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatRelativeTr(isoDate: string): string {
  const ms = Date.parse(isoDate);
  if (Number.isNaN(ms)) return 'Bilinmiyor';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} sa önce`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} gün önce`;
  return formatDateTr(isoDate);
}

function formatMoney(moneyMinor: number): string {
  return `${(moneyMinor / 100).toLocaleString('tr-TR', {
    maximumFractionDigits: 2,
  })}$`;
}

// Deterministic pseudo-random helper for crisp procedural Minecraft block textures
function hash2d(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 0xffffffff;
}

function drawPixelText(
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

function drawMinecraftPanel(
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
    recessed?: boolean;
  } = {}
): void {
  const {
    fill = '#181b24',
    outerBorder = '#08090d',
    topHighlight = options.recessed ? '#0d0f15' : '#32374a',
    bottomShadow = options.recessed ? '#2c3142' : '#0f1118',
    accentTop,
  } = options;

  // Outer 2px dark pixel outline
  ctx.fillStyle = outerBorder;
  ctx.fillRect(x, y, w, h);

  // Inner fill
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  // Bevel top & left
  ctx.fillStyle = topHighlight;
  ctx.fillRect(x + 2, y + 2, w - 4, 2);
  ctx.fillRect(x + 2, y + 2, 2, h - 4);

  // Bevel bottom & right
  ctx.fillStyle = bottomShadow;
  ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
  ctx.fillRect(x + w - 4, y + 2, 2, h - 4);

  if (accentTop) {
    ctx.fillStyle = accentTop;
    ctx.fillRect(x + 2, y + 2, w - 4, 3);
  }
}

function drawDeepslateBackground(ctx: SKRSContext2D, width: number, height: number): void {
  ctx.fillStyle = '#11131a';
  ctx.fillRect(0, 0, width, height);

  // Procedural dark Minecraft deepslate-brick pixel texture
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

  // Subtle brick mortar lines every 48px
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < height; y += 48) {
    ctx.fillRect(0, y, width, 2);
    const offset = (y / 48) % 2 === 0 ? 0 : 48;
    for (let x = offset; x < width; x += 96) {
      ctx.fillRect(x, y, 2, 48);
    }
  }

  // Subtle top vignette
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255, 210, 63, 0.04)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draws an isometric 2:1 Minecraft block prism centered horizontally at `cx`,
 * with the top diamond's center at `topCy`.
 */
function drawIsometricBlock(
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

  // Top face
  ctx.beginPath();
  ctx.moveTo(topN.x, topN.y);
  ctx.lineTo(topE.x, topE.y);
  ctx.lineTo(topS.x, topS.y);
  ctx.lineTo(topW.x, topW.y);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();

  // Subtle pixel grid tiles on top face
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = 1.5;
  const steps = 4;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    // Lines parallel to NE-SW
    ctx.beginPath();
    ctx.moveTo(topN.x + (topE.x - topN.x) * t, topN.y + (topE.y - topN.y) * t);
    ctx.lineTo(topW.x + (topS.x - topW.x) * t, topW.y + (topS.y - topW.y) * t);
    ctx.stroke();

    // Lines parallel to NW-SE
    ctx.beginPath();
    ctx.moveTo(topN.x + (topW.x - topN.x) * t, topN.y + (topW.y - topN.y) * t);
    ctx.lineTo(topE.x + (topS.x - topE.x) * t, topE.y + (topS.y - topE.y) * t);
    ctx.stroke();
  }

  // Optional inner glowing trim on top diamond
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

  // Optional accent stripe along the upper rim of side faces (like gilded blackstone / gold trim)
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

  // Stone-brick vertical & horizontal mortar hints on side faces
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1.5;
  const midH = Math.floor(height * 0.55);
  ctx.beginPath();
  ctx.moveTo(topW.x, topW.y + midH);
  ctx.lineTo(topS.x, topS.y + midH);
  ctx.lineTo(topE.x, topE.y + midH);
  ctx.stroke();

  // Crisp pixel-style edges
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

  // Inner ridge highlights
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

function drawPixelSprite(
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

const ICONS = {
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
    palette: {
      D: '#4deeea',
      L: '#9ff9f7',
      G: '#ffd23f',
      B: '#8b5a2b',
    },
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
    palette: {
      W: '#e5e7eb',
      G: '#9ca3af',
      D: '#1f2937',
    },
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
    palette: {
      Y: '#ffd23f',
      L: '#fff3b0',
    },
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
    palette: {
      G: '#ffd23f',
      D: '#1e293b',
      B: '#60a5fa',
      Y: '#fef08a',
    },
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
    palette: {
      G: '#22c55e',
      L: '#4ade80',
      B: '#0b0f14',
    },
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
    palette: {
      D: '#38bdf8',
      L: '#bae6fd',
      B: '#a16207',
    },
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
    palette: {
      G: '#4ade80',
      L: '#86efac',
      D: '#925d37',
      B: '#6d4326',
    },
  },
};

async function fetchSkinBodyImage(playerName: string): Promise<Image | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch(getPlayerBodyUrl(playerName, 256), {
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

export async function renderPlayerCard(
  profile: TesmpPlayerProfile
): Promise<Buffer> {
  ensureFontsRegistered();

  const WIDTH = 1080;
  const HEIGHT = 620;
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const rankTheme = getRankTheme(profile.rank);
  const skinImage = await fetchSkinBodyImage(profile.name);

  // 1. Background + Outer Minecraft Card Frame
  drawDeepslateBackground(ctx, WIDTH, HEIGHT);
  drawMinecraftPanel(ctx, 8, 8, WIDTH - 16, HEIGHT - 16, {
    fill: 'rgba(17, 19, 26, 0.55)',
    outerBorder: '#06070a',
    topHighlight: '#363b4e',
    bottomShadow: '#0d0f15',
  });

  // Golden Minecraft corner studs
  ctx.fillStyle = '#ffd23f';
  const corners: Array<[number, number]> = [
    [12, 12],
    [WIDTH - 20, 12],
    [12, HEIGHT - 20],
    [WIDTH - 20, HEIGHT - 20],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 8, 8);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(cx, cy, 3, 3);
    ctx.fillStyle = '#ffd23f';
  }

  // 2. Left Stage Panel (Podium + Full-Body Skin)
  const stageX = 28;
  const stageY = 28;
  const stageW = 326;
  const stageH = HEIGHT - 56;

  drawMinecraftPanel(ctx, stageX, stageY, stageW, stageH, {
    fill: '#0e1017',
    outerBorder: '#06070a',
    recessed: true,
  });

  // Atmospheric radial spotlight behind the player & podium
  const stageCx = stageX + Math.floor(stageW / 2);
  const spotlight = ctx.createRadialGradient(
    stageCx,
    stageY + 250,
    18,
    stageCx,
    stageY + 280,
    210
  );
  spotlight.addColorStop(0, rankTheme.glow);
  spotlight.addColorStop(0.55, 'rgba(255, 210, 63, 0.06)');
  spotlight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spotlight;
  ctx.fillRect(stageX + 4, stageY + 4, stageW - 8, stageH - 8);

  // Subtle floating Minecraft pixel sparks inside stage
  for (let i = 0; i < 18; i++) {
    const px = stageX + 20 + Math.floor(hash2d(i, 1, 99) * (stageW - 44));
    const py = stageY + 20 + Math.floor(hash2d(i, 2, 99) * (stageH - 140));
    const size = hash2d(i, 3, 99) > 0.65 ? 4 : 3;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255, 210, 63, 0.35)' : 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(px, py, size, size);
  }

  // 3. Draw 2-Tier Isometric Minecraft Podium
  const podiumTopCy = stageY + 410;

  // Ground shadow beneath lower podium
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(stageCx, podiumTopCy + 84, 128, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lower wide stone-brick plinth
  drawIsometricBlock(ctx, stageCx, podiumTopCy + 34, 122, 56, 30, {
    top: '#343949',
    left: '#252936',
    right: '#1a1d27',
    outline: '#0b0d13',
  });

  // Upper gilded chiseled podium block
  drawIsometricBlock(ctx, stageCx, podiumTopCy, 86, 40, 38, {
    top: '#474d61',
    topTrim: rankTheme.border,
    left: '#323747',
    right: '#232735',
    outline: '#090b10',
    accentStripe: rankTheme.border,
  });

  // Contact shadow on top of podium directly under boots
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(stageCx, podiumTopCy + 4, 48, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Draw Full-Body Skin standing squarely on top of the podium!
  if (skinImage) {
    const targetH = 376;
    const aspect = skinImage.width / skinImage.height;
    const targetW = Math.round(targetH * aspect);
    const skinX = Math.round(stageCx - targetW / 2);
    // Align the bottom tip of the isometric boots onto the center-front of the podium diamond
    const skinY = Math.round(podiumTopCy + 16 - targetH);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, targetW, targetH);
  }

  // Status badge centered cleanly below the podium
  const statusLabel = profile.online ? 'ÇEVRİMİÇİ' : 'ÇEVRİMDIŞI';
  ctx.font = `700 18px "${FONT_FAMILY}", sans-serif`;
  const statusTextW = Math.ceil(ctx.measureText(statusLabel).width);
  const statusContentW = 10 + 10 + statusTextW;
  const statusPillW = Math.max(186, statusContentW + 40);
  const statusPillH = 34;
  const statusPillX = Math.round(stageCx - statusPillW / 2);
  const statusPillY = stageY + stageH - 46;

  drawMinecraftPanel(ctx, statusPillX, statusPillY, statusPillW, statusPillH, {
    fill: profile.online ? '#123420' : '#1b1e28',
    outerBorder: '#07080c',
    topHighlight: profile.online ? '#22c55e' : '#3a4052',
    bottomShadow: profile.online ? '#0b2214' : '#101218',
  });

  const statusStartX = Math.round(stageCx - statusContentW / 2);
  ctx.fillStyle = profile.online ? '#55ff55' : '#6b7280';
  ctx.fillRect(statusStartX, statusPillY + 12, 10, 10);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawPixelText(
    ctx,
    statusLabel,
    statusStartX + 20,
    statusPillY + statusPillH / 2 + 1,
    profile.online ? '#86efac' : '#cbd5e1',
    2
  );

  // 5. Right Side: Header + Stats
  const rightX = stageX + stageW + 24;
  const rightW = WIDTH - rightX - 28;

  // Top-right TeSMP brand tag
  const brandText = 'TESMP.NET';
  ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
  const brandW = Math.ceil(ctx.measureText(brandText).width) + 24;
  const brandX = rightX + rightW - brandW;
  const brandY = 32;
  drawMinecraftPanel(ctx, brandX, brandY, brandW, 32, {
    fill: '#241e0d',
    outerBorder: '#08090d',
    topHighlight: '#ffd23f',
    bottomShadow: '#141007',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, brandText, brandX + brandW / 2, brandY + 17, '#ffd23f', 2);

  // Rank pill
  ctx.font = `700 16px "${FONT_FAMILY}", sans-serif`;
  const rankLabel = rankTheme.label.toLocaleUpperCase('tr-TR');
  const rankW = Math.ceil(ctx.measureText(rankLabel).width) + 22;
  const rankY = 32;
  drawMinecraftPanel(ctx, rightX, rankY, rankW, 30, {
    fill: rankTheme.bg,
    outerBorder: '#07080b',
    topHighlight: rankTheme.border,
    bottomShadow: '#0b0c10',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, rankLabel, rightX + rankW / 2, rankY + 16, rankTheme.text, 2);

  // Team pill next to rank (if present)
  if (profile.team) {
    const teamLabel = `TAKIM: ${profile.team}`;
    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    const teamW = Math.min(260, Math.ceil(ctx.measureText(teamLabel).width) + 22);
    const teamX = rightX + rankW + 10;
    drawMinecraftPanel(ctx, teamX, rankY, teamW, 30, {
      fill: '#132a36',
      outerBorder: '#07080b',
      topHighlight: '#38bdf8',
      bottomShadow: '#0b1820',
    });
    ctx.textAlign = 'center';
    drawPixelText(ctx, teamLabel, teamX + teamW / 2, rankY + 16, '#bae6fd', 2);
  }

  // Player Name (large Minecraft title with hard pixel shadow)
  const nameFontSize = profile.name.length > 13 ? 38 : 44;
  ctx.font = `700 ${nameFontSize}px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(ctx, profile.name, rightX, 72, '#ffffff', 3, 'rgba(0,0,0,0.85)');

  // Horizontal pixel groove divider
  const divY = 128;
  ctx.fillStyle = '#07080b';
  ctx.fillRect(rightX, divY, rightW, 2);
  ctx.fillStyle = '#2d3244';
  ctx.fillRect(rightX, divY + 2, rightW, 2);

  // 6. Primary PvP Cards Row (3 slots)
  const pvpY = 144;
  const pvpH = 104;
  const pvpGap = 14;
  const pvpCardW = Math.floor((rightW - pvpGap * 2) / 3);

  const totalFights = profile.kills + profile.deaths;
  const winRate =
    totalFights > 0 ? Math.round((profile.kills / totalFights) * 100) : 0;

  const primaryStats = [
    {
      label: 'ÖLDÜRME',
      value: formatNumber(profile.kills),
      accent: '#ff6b6b',
      valueColor: '#ff9e9e',
      icon: ICONS.sword,
    },
    {
      label: 'ÖLÜM',
      value: formatNumber(profile.deaths),
      accent: '#a78bfa',
      valueColor: '#ddd6fe',
      icon: ICONS.skull,
    },
    {
      label: 'KDR ORANI',
      value: profile.kdr.toFixed(2),
      accent: '#ffd23f',
      valueColor: '#ffe57f',
      icon: ICONS.star,
    },
  ];

  primaryStats.forEach((stat, idx) => {
    const cx = rightX + idx * (pvpCardW + pvpGap);
    const cardW = idx === primaryStats.length - 1 ? rightX + rightW - cx : pvpCardW;
    drawMinecraftPanel(ctx, cx, pvpY, cardW, pvpH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentTop: stat.accent,
      recessed: true,
    });

    // Pixel icon top-right
    drawPixelSprite(ctx, stat.icon.grid, stat.icon.palette, cx + cardW - 44, pvpY + 16, 4);

    // Label
    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, stat.label, cx + 16, pvpY + 18, '#9ca3af', 1);

    // Big value
    ctx.font = `700 34px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, stat.value, cx + 16, pvpY + 46, stat.valueColor, 2);
  });

  // 7. Minecraft XP-Bar Style PvP Ratio Bar
  const xpY = 264;
  const xpH = 44;
  drawMinecraftPanel(ctx, rightX, xpY, rightW, xpH, {
    fill: '#141720',
    outerBorder: '#08090d',
    recessed: true,
  });

  ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, 'PVP BAŞARI ORANI', rightX + 14, xpY + 14, '#9ca3af', 1);

  ctx.textAlign = 'right';
  drawPixelText(
    ctx,
    totalFights > 0 ? `%${winRate}  (${formatNumber(profile.kills)}K / ${formatNumber(profile.deaths)}D)` : 'Henüz PvP yok',
    rightX + rightW - 14,
    xpY + 14,
    totalFights > 0 ? '#86efac' : '#6b7280',
    1
  );

  // XP bar track
  const barX = rightX + 14;
  const barY = xpY + 26;
  const barW = rightW - 28;
  const barH = 10;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#252a38';
  ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);

  if (totalFights > 0) {
    const fillW = Math.round(((barW - 2) * winRate) / 100);
    // Remaining deaths portion in muted crimson
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);
    // Kills portion in classic Minecraft XP emerald green
    if (fillW > 0) {
      ctx.fillStyle = '#55ff55';
      ctx.fillRect(barX + 1, barY + 1, fillW, barH - 2);
      ctx.fillStyle = '#b9fbc0';
      ctx.fillRect(barX + 1, barY + 1, fillW, 3);
    }
  }

  // Classic Minecraft XP bar segment notches
  ctx.fillStyle = '#07090d';
  const segments = 10;
  for (let i = 1; i < segments; i++) {
    const sx = barX + Math.round((barW * i) / segments);
    ctx.fillRect(sx, barY, 2, barH);
  }

  // 8. Secondary World & Activity Stats Grid (2x2 slots)
  const gridY = 324;
  const gridGap = 14;
  const gridCardW = Math.floor((rightW - gridGap) / 2);
  const gridCardH = 92;

  const secondaryStats = [
    {
      label: 'OYUN SÜRESİ',
      value: formatPlaytime(profile.playtime_seconds),
      accent: '#ffd23f',
      icon: ICONS.clock,
    },
    {
      label: 'MOB ÖLDÜRME',
      value: formatNumber(profile.mobs_killed),
      accent: '#4ade80',
      icon: ICONS.creeper,
    },
    {
      label: 'KIRILAN BLOK',
      value: formatNumber(profile.blocks_broken),
      accent: '#38bdf8',
      icon: ICONS.pickaxe,
    },
    {
      label: 'KOYULAN BLOK',
      value: formatNumber(profile.blocks_placed),
      accent: '#f59e0b',
      icon: ICONS.block,
    },
  ];

  secondaryStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + col * (gridCardW + gridGap);
    const sy = gridY + row * (gridCardH + gridGap);

    drawMinecraftPanel(ctx, sx, sy, gridCardW, gridCardH, {
      fill: '#161923',
      outerBorder: '#08090d',
      recessed: true,
    });

    // Left vertical pixel accent bar
    ctx.fillStyle = stat.accent;
    ctx.fillRect(sx + 2, sy + 2, 4, gridCardH - 4);

    // Icon box
    const iconBoxX = sx + 18;
    const iconBoxY = sy + Math.floor((gridCardH - 48) / 2);
    drawMinecraftPanel(ctx, iconBoxX, iconBoxY, 48, 48, {
      fill: '#0f121a',
      outerBorder: '#07080b',
      recessed: true,
    });
    drawPixelSprite(ctx, stat.icon.grid, stat.icon.palette, iconBoxX + 8, iconBoxY + 8, 4);

    // Text
    const textX = iconBoxX + 62;
    ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, stat.label, textX, sy + 18, '#9ca3af', 1);

    ctx.font = `700 28px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, stat.value, textX, sy + 42, '#f8fafc', 2);
  });

  // 9. Footer Bar (First Seen, Last Seen, optional Balances)
  const footerY = 538;
  const footerH = 54;
  drawMinecraftPanel(ctx, rightX, footerY, rightW, footerH, {
    fill: '#131620',
    outerBorder: '#08090d',
    recessed: true,
  });

  const hasBalances = profile.money_minor != null || profile.shards != null;
  ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const firstSeenText = `İlk Giriş: ${formatDateTr(profile.first_seen_at)}`;
  const lastSeenText = profile.online
    ? 'Son Görülme: Şu an oyunda'
    : `Son Görülme: ${formatRelativeTr(profile.last_seen_at)}`;

  if (hasBalances) {
    const balanceParts: string[] = [];
    if (profile.money_minor != null) balanceParts.push(formatMoney(profile.money_minor));
    if (profile.shards != null) balanceParts.push(`${formatNumber(profile.shards)} Shard`);

    drawPixelText(
      ctx,
      `${firstSeenText}   •   ${lastSeenText}`,
      rightX + 16,
      footerY + footerH / 2,
      '#cbd5e1',
      1
    );
    ctx.textAlign = 'right';
    drawPixelText(
      ctx,
      balanceParts.join('  |  '),
      rightX + rightW - 16,
      footerY + footerH / 2,
      '#ffd23f',
      1
    );
  } else {
    drawPixelText(ctx, firstSeenText, rightX + 16, footerY + footerH / 2, '#cbd5e1', 1);
    ctx.textAlign = 'right';
    drawPixelText(
      ctx,
      lastSeenText,
      rightX + rightW - 16,
      footerY + footerH / 2,
      profile.online ? '#86efac' : '#cbd5e1',
      1
    );
  }

  return canvas.toBuffer('image/png');
}

import type { Image } from '@napi-rs/canvas';
import {
  CARD_WIDTH,
  FONT_SIZE,
  ICONS_16,
  MC,
  createMcCanvas,
  drawBackground,
  drawBevelPanel,
  drawMcBadge,
  drawMcText,
  drawSlotWithIcon,
  drawTwoStepPixelPodium,
  formatDateTr,
  formatDecimal,
  formatInt,
  formatMoney,
  formatPlaytime,
  formatRelativeTr,
  loadRemoteImage,
  px,
  setMcFont,
  truncateText,
  wrapText,
  type Sprite16,
} from './mcCanvas.js';
import {
  getPlayerBodyUrl,
  type TesmpPlayerPlaces,
  type TesmpPlayerProfile,
} from './tesmp.js';
import { formatCompactMinorMoney } from './tesmpMe.js';

export type WrappedSlideIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const WRAPPED_SLIDE_LABELS = [
  'Giriş',
  'Unvan',
  'Savaş',
  'Dünya',
  'Ekonomi',
  'Özet',
] as const;

export const WRAPPED_SLIDE_COUNT = WRAPPED_SLIDE_LABELS.length;

export interface WrappedArchetype {
  title: string;
  tagline: string;
  icon: Sprite16;
}

export interface BestRankHighlight {
  key: keyof TesmpPlayerPlaces;
  label: string;
  place: number;
  percentile?: number;
}

export interface WrappedStats {
  daysOnServer: number;
  dailyAvgSeconds: number;
  totalBlocks: number;
  blocksPerHour: number;
  brokenStacks: number;
  brokenShulkers: number;
  placedStacks: number;
  mobsPerHour: number;
  computedKdr: number;
  archetype: WrappedArchetype;
  combatNote: string;
  economyNote: string;
  bestRank: BestRankHighlight | null;
}

const RANK_LABELS: Record<keyof TesmpPlayerPlaces, string> = {
  money: 'Para',
  shard: 'Shard',
  bounty: 'Ödül',
  playtime: 'Süre',
  kills: 'Kill',
  deaths: 'Ölüm',
  kdr: 'KDR',
  blocks_broken: 'Kırılan',
  blocks_placed: 'Koyulan',
  mobs_killed: 'Mob',
};

function computeBestRank(profile: TesmpPlayerProfile): BestRankHighlight | null {
  const places = profile.places;
  if (!places) return null;

  const candidates: Array<keyof TesmpPlayerPlaces> = [
    'money',
    'shard',
    'bounty',
    'playtime',
    'kills',
    'kdr',
    'blocks_broken',
    'blocks_placed',
    'mobs_killed',
  ];

  let best: BestRankHighlight | null = null;
  for (const key of candidates) {
    const place = places[key];
    if (typeof place !== 'number' || place <= 0) continue;
    const total = profile.ranked_totals?.[key];
    const percentile =
      typeof total === 'number' && total > 0
        ? Math.max(0.1, (place / total) * 100)
        : undefined;

    if (!best || place < best.place) {
      best = {
        key,
        label: RANK_LABELS[key],
        place,
        percentile,
      };
    }
  }
  return best;
}

export function computeWrappedStats(profile: TesmpPlayerProfile): WrappedStats {
  const firstMs = Date.parse(profile.first_seen_at);
  const elapsedMs = Number.isNaN(firstMs)
    ? 86_400_000
    : Math.max(86_400_000, Date.now() - firstMs);
  const daysOnServer = Math.max(1, Math.ceil(elapsedMs / 86_400_000));
  const dailyAvgSeconds = Math.round(profile.playtime_seconds / daysOnServer);

  const totalHours = profile.playtime_seconds / 3600;
  const totalBlocks = profile.blocks_broken + profile.blocks_placed;
  const blocksPerHour =
    totalHours >= 0.1 ? Math.round(totalBlocks / totalHours) : 0;
  const brokenStacks = Math.floor(profile.blocks_broken / 64);
  const brokenShulkers = Math.floor(profile.blocks_broken / 1728);
  const placedStacks = Math.floor(profile.blocks_placed / 64);
  const mobsPerHour = totalHours >= 0.1 ? profile.mobs_killed / totalHours : 0;
  const computedKdr = profile.deaths === 0 ? profile.kills : profile.kdr;
  const bestRank = computeBestRank(profile);

  const moneyMinor = profile.money_minor ?? 0;
  const shards = profile.shards ?? 0;
  const bountyMinor = profile.bounty_minor ?? 0;
  const moneyPlace = profile.places?.money;
  const shardPlace = profile.places?.shard;
  const bountyPlace = profile.places?.bounty;

  let archetype: WrappedArchetype;
  if (bountyPlace === 1 || bountyMinor >= 10_000_000) {
    archetype = {
      title: 'Aranan Hedef',
      tagline: 'Başına konan ödülle herkesin hedefinde.',
      icon: ICONS_16.skull,
    };
  } else if ((moneyPlace != null && moneyPlace <= 10) || moneyMinor >= 10_000_000) {
    archetype = {
      title: 'Ekonomi Baronu',
      tagline: 'TeSMP piyasasına yön veren büyük tüccar.',
      icon: ICONS_16.coin,
    };
  } else if ((shardPlace != null && shardPlace <= 10) || shards >= 400) {
    archetype = {
      title: 'Shard Koleksiyoncusu',
      tagline: 'Nadir shard hazinesinin koruyucusu.',
      icon: ICONS_16.shard,
    };
  } else if (profile.kills >= 20 && computedKdr >= 2) {
    archetype = {
      title: 'PvP Ustası',
      tagline: 'Arenadan zaferle çıkan keskin kılıç.',
      icon: ICONS_16.sword,
    };
  } else if (profile.kills >= 15) {
    archetype = {
      title: 'Savaşçı',
      tagline: 'Mücadeleden geri adım atmıyor.',
      icon: ICONS_16.sword,
    };
  } else if (profile.blocks_broken >= 100_000) {
    archetype = {
      title: 'Derin Madenci',
      tagline: 'Kazması durmadan dünyayı şekillendiriyor.',
      icon: ICONS_16.pickaxe,
    };
  } else if (
    profile.blocks_placed >= 15_000 &&
    profile.blocks_placed >= profile.blocks_broken * 0.35
  ) {
    archetype = {
      title: 'Usta Mimar',
      tagline: 'Blok blok kendi mirasını inşa ediyor.',
      icon: ICONS_16.grass,
    };
  } else if (profile.mobs_killed >= 2_500) {
    archetype = {
      title: 'Canavar Avcısı',
      tagline: 'Gecenin yaratıklarına göz açtırmıyor.',
      icon: ICONS_16.creeper,
    };
  } else if (profile.blocks_broken >= 25_000) {
    archetype = {
      title: 'Madenci',
      tagline: 'Maden tünellerinin vazgeçilmez ismi.',
      icon: ICONS_16.pickaxe,
    };
  } else if (profile.playtime_seconds >= 3 * 86_400) {
    archetype = {
      title: 'TeSMP Müdavimi',
      tagline: 'Sunucunun sadık ve deneyimli oyuncusu.',
      icon: ICONS_16.clock,
    };
  } else if (profile.playtime_seconds >= 12 * 3_600) {
    archetype = {
      title: 'Maceracı',
      tagline: 'TeSMP dünyasında kendi yolunu çiziyor.',
      icon: ICONS_16.star,
    };
  } else {
    archetype = {
      title: 'Yeni Kaşif',
      tagline: 'TeSMP yolculuğuna yeni adım attı.',
      icon: ICONS_16.book,
    };
  }

  let combatNote: string;
  if (bountyMinor > 0) {
    combatNote = `Başına ${formatMoney(bountyMinor)} ödül konmuş — dikkatli ol!`;
  } else if (profile.kills === 0 && profile.deaths === 0) {
    combatNote = 'Henüz PvP savaşına girmedi.';
  } else if (profile.deaths === 0 && profile.kills > 0) {
    combatNote = 'Hiç ölmeden tüm savaşlardan sağ çıktı.';
  } else if (computedKdr >= 2) {
    combatNote = 'Savaş alanında net üstünlük kurdu.';
  } else if (computedKdr >= 1) {
    combatNote = 'Dengeli ve istikrarlı bir savaş performansı.';
  } else if (profile.kills === 0) {
    combatNote = 'Savaş yerine hayatta kalmaya odaklandı.';
  } else {
    combatNote = 'Zorlu çarpışmalarda tecrübe kazandı.';
  }

  let economyNote: string;
  if (moneyPlace === 1) {
    economyNote = 'TeSMP ekonomisinin zirvesinde (#1 en zengin oyuncu)!';
  } else if (bountyMinor > 0 && bountyPlace != null) {
    economyNote = `Aktif kelle ödülünde #${formatInt(bountyPlace)} sırada (${formatInt(profile.bounty_count ?? 1)} teklif).`;
  } else if (moneyPlace != null && moneyPlace <= 25) {
    economyNote = `Sunucunun en zengin ilk ${formatInt(moneyPlace)} oyuncusu arasında.`;
  } else if (shardPlace != null && shardPlace <= 25) {
    economyNote = `Shard sıralamasında #${formatInt(shardPlace)} ile üst sıralarda.`;
  } else if ((profile.active_listings_count ?? 0) > 0) {
    economyNote = `İhale evinde şu an ${formatInt(profile.active_listings_count ?? 0)} aktif ilanı bulunuyor.`;
  } else if (profile.money_minor != null || profile.shards != null) {
    economyNote = 'TeSMP ekonomisinde kendi servetini büyütüyor.';
  } else {
    economyNote = 'Bu oyuncu için henüz tesmp.me ekonomi kaydı oluşmadı.';
  }

  return {
    daysOnServer,
    dailyAvgSeconds,
    totalBlocks,
    blocksPerHour,
    brokenStacks,
    brokenShulkers,
    placedStacks,
    mobsPerHour,
    computedKdr,
    archetype,
    combatNote,
    economyNote,
    bestRank,
  };
}

const SLIDE_WIDTH = CARD_WIDTH; // 1080 px
const SLIDE_HEIGHT = 620; // Uniform across all 6 slides so flipping never jumps

function formatRankTag(place?: number): string | null {
  if (typeof place !== 'number' || place <= 0) return null;
  return `#${formatInt(place)}`;
}

function rankTagColor(place?: number): string {
  return place === 1 ? MC.gold : MC.textSecondary;
}

function drawSlideFooter(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  leftText: string,
  slideIndex: WrappedSlideIndex
): void {
  const gap = px(6); // 24 px
  const footerY = SLIDE_HEIGHT - gap - FONT_SIZE.label;

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  drawMcText(
    ctx,
    truncateText(ctx, leftText, SLIDE_WIDTH - gap * 2 - 240),
    gap,
    footerY,
    MC.textSecondary,
    'left',
    2
  );

  const pageTag = `${slideIndex + 1} / ${WRAPPED_SLIDE_COUNT} · ${WRAPPED_SLIDE_LABELS[slideIndex]}`;
  drawMcText(ctx, pageTag, SLIDE_WIDTH - gap, footerY, MC.textSecondary, 'right', 2);
}

function drawSkinStagePanel(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  skinImage: Image | null,
  x: number,
  y: number,
  w: number,
  h: number,
  bottomBadge: {
    text: string;
    fill: string;
    border: string;
    textColor: string;
    dotColor?: string;
  }
): void {
  drawBevelPanel(ctx, x, y, w, h);

  const cx = x + Math.floor(w / 2);
  const badgeH = 36;
  const badgeY = y + h - px(6) - badgeH;

  const availTop = y + px(5);
  const availBottom = badgeY - px(4);
  const availH = availBottom - availTop;

  const podiumScale = 0.92;
  const podiumBottomOffset = Math.round(116 * podiumScale);
  const skinH = Math.min(340, availH - podiumBottomOffset - 8);
  const totalAssemblyH = skinH - 14 + podiumBottomOffset;
  const assemblyTopY = availTop + Math.floor((availH - totalAssemblyH) / 2);
  const podiumTopCy = assemblyTopY + skinH - 14;

  drawTwoStepPixelPodium(ctx, cx, podiumTopCy, podiumScale);

  if (skinImage) {
    const drawW = Math.round(skinH * (skinImage.width / skinImage.height));
    const skinX = Math.round(cx - drawW / 2);
    const skinY = Math.round(podiumTopCy + 14 - skinH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, drawW, skinH);
  }

  setMcFont(ctx, FONT_SIZE.label, 700);
  const estW =
    Math.ceil(ctx.measureText(bottomBadge.text).width) +
    24 +
    (bottomBadge.dotColor ? 16 : 0);
  drawMcBadge(ctx, Math.round(cx - estW / 2), badgeY, bottomBadge.text, {
    fill: bottomBadge.fill,
    border: bottomBadge.border,
    textColor: bottomBadge.textColor,
    dotColor: bottomBadge.dotColor,
    height: badgeH,
  });
}

function drawSlotCell(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  options: {
    x: number;
    y: number;
    colW: number;
    slotSize: number;
    icon: Sprite16;
    label: string;
    value: string;
    valueColor?: string;
    rankPlace?: number;
  }
): void {
  const { x, y, colW, slotSize, icon, label, value, valueColor, rankPlace } = options;
  drawSlotWithIcon(ctx, icon, x, y, slotSize, 3);

  const tx = x + slotSize + 16;
  const tw = colW - slotSize - 16;

  ctx.textBaseline = 'top';
  const rankTag = formatRankTag(rankPlace);
  let labelMaxW = tw;

  if (rankTag) {
    setMcFont(ctx, FONT_SIZE.label, rankPlace === 1 ? 700 : 400);
    const rankW = Math.ceil(ctx.measureText(rankTag).width);
    setMcFont(ctx, FONT_SIZE.label, 400);
    const labelW = Math.ceil(ctx.measureText(label).width);

    if (labelW + rankW + 10 <= tw) {
      setMcFont(ctx, FONT_SIZE.label, rankPlace === 1 ? 700 : 400);
      drawMcText(ctx, rankTag, tx + tw, y + 2, rankTagColor(rankPlace), 'right', 2);
      labelMaxW = tw - rankW - 10;
    }
  }

  setMcFont(ctx, FONT_SIZE.label, 400);
  drawMcText(
    ctx,
    truncateText(ctx, label, labelMaxW),
    tx,
    y + 2,
    MC.textSecondary,
    'left',
    2
  );

  setMcFont(ctx, FONT_SIZE.value, 700);
  let val = value;
  if (ctx.measureText(val).width > tw) {
    setMcFont(ctx, px(6), 700);
    val = truncateText(ctx, val, tw);
  }
  drawMcText(ctx, val, tx, y + 30, valueColor ?? MC.text, 'left', 3);
}

// ============================================================================
// Slide 1 / 6 — Açılış (Giriş)
// ============================================================================

function renderIntroSlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats,
  skinImage: Image | null
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const leftW = px(76); // 304 px
  const rightX = gap + leftW + gap; // 352 px
  const rightW = SLIDE_WIDTH - rightX - gap; // 704 px
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  const hasRank = Boolean(profile.rank);
  drawSkinStagePanel(ctx, skinImage, gap, gap, leftW, panelsBottom - gap, {
    text: profile.rank ?? 'Oyuncu',
    fill: hasRank ? MC.goldBg : MC.bg,
    border: hasRank ? MC.gold : MC.bevelLight,
    textColor: hasRank ? MC.gold : MC.textSecondary,
  });

  // Top Header: TeSMP Wrapped + tesmp.net
  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'tesmp.net', rightX + rightW, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(ctx, 'TeSMP Wrapped', rightX, gap, MC.gold, 'left', 4);

  // Panel 1: Welcome Hero Block
  const p1Y = gap + FONT_SIZE.hero + gap;
  const p1H = px(68); // 272 px
  drawBevelPanel(ctx, rightX, p1Y, rightW, p1H);

  const innerX = rightX + px(7);
  const innerW = rightW - px(14);

  setMcFont(ctx, FONT_SIZE.value, 400);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'Hoş geldin,', innerX, p1Y + px(7), MC.textSecondary, 'left', 3);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(
    ctx,
    truncateText(ctx, profile.name, innerW),
    innerX,
    p1Y + px(7) + 40,
    MC.text,
    'left',
    4
  );

  const introLine = `${formatDateTr(profile.first_seen_at)} tarihinden beri TeSMP dünyasındasın. Savaşlarını, kazdığın blokları, ekonomini ve sunucu sıralamalarını özetledik.`;
  setMcFont(ctx, FONT_SIZE.label, 400);
  const wrappedIntro = wrapText(ctx, introLine, innerW, 3);
  wrappedIntro.forEach((line, li) => {
    drawMcText(
      ctx,
      line,
      innerX,
      p1Y + px(7) + 104 + li * 28,
      MC.textSecondary,
      'left',
      2
    );
  });

  const bottomMetaY = p1Y + p1H - px(7) - FONT_SIZE.label;
  if (profile.bounty_minor != null && profile.bounty_minor > 0) {
    const bountyText = `Aktif ödül: ${formatMoney(profile.bounty_minor)}`;
    setMcFont(ctx, FONT_SIZE.label, 700);
    drawMcText(ctx, bountyText, rightX + rightW - px(7), bottomMetaY, MC.red, 'right', 2);
  }

  if (profile.team) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    const clanLabel =
      profile.team_member_count && profile.team_member_count > 1
        ? `Klan: ${profile.team} (${formatInt(profile.team_member_count)} üye)`
        : `Klan: ${profile.team}`;
    const maxClanW =
      profile.bounty_minor != null && profile.bounty_minor > 0
        ? Math.floor(innerW * 0.52)
        : innerW;
    drawMcText(
      ctx,
      truncateText(ctx, clanLabel, maxClanW),
      innerX,
      bottomMetaY,
      MC.text,
      'left',
      2
    );
  }

  // Panel 2: Opening Milestones (Sunucuda geçen | En iyi sıralama or İlk giriş)
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, rightX, p2Y, rightW, p2H);

  const padX = px(6);
  const colGap = px(5);
  const colW = Math.floor((rightW - padX * 2 - colGap) / 2);
  const slotSize = px(16); // 64 px
  const slotY = p2Y + Math.floor((p2H - slotSize) / 2);

  drawSlotCell(ctx, {
    x: rightX + padX,
    y: slotY,
    colW,
    slotSize,
    icon: ICONS_16.clock,
    label: 'Sunucuda geçen',
    value: `${formatInt(stats.daysOnServer)} gün`,
  });

  if (stats.bestRank) {
    drawSlotCell(ctx, {
      x: rightX + padX + colW + colGap,
      y: slotY,
      colW,
      slotSize,
      icon: ICONS_16.star,
      label: 'En iyi sıralama',
      value: `${stats.bestRank.label} #${formatInt(stats.bestRank.place)}`,
      valueColor: stats.bestRank.place === 1 ? MC.gold : MC.text,
    });
  } else {
    drawSlotCell(ctx, {
      x: rightX + padX + colW + colGap,
      y: slotY,
      colW,
      slotSize,
      icon: ICONS_16.book,
      label: 'İlk giriş',
      value: formatDateTr(profile.first_seen_at),
    });
  }

  drawSlideFooter(ctx, 'Devam etmek için Başla butonuna tıkla.', 0);

  return canvas.toBuffer('image/png');
}

// ============================================================================
// Slide 2 / 6 — Unvan & Zaman
// ============================================================================

function renderArchetypeSlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats,
  skinImage: Image | null
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const leftW = px(76); // 304 px
  const rightX = gap + leftW + gap; // 352 px
  const rightW = SLIDE_WIDTH - rightX - gap; // 704 px
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  drawSkinStagePanel(ctx, skinImage, gap, gap, leftW, panelsBottom - gap, {
    text: profile.online ? 'Çevrimiçi' : 'Çevrimdışı',
    fill: profile.online ? MC.greenBg : MC.bg,
    border: profile.online ? MC.green : MC.bevelLight,
    textColor: profile.online ? MC.green : MC.textSecondary,
    dotColor: profile.online ? MC.green : MC.textSecondary,
  });

  // Header
  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, rightX + rightW, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(
    ctx,
    truncateText(ctx, profile.name, rightW - brandW - 20),
    rightX,
    gap,
    MC.text,
    'left',
    4
  );

  const badgeY = gap + FONT_SIZE.hero + 12;
  let tagX = rightX;
  const hasRank = Boolean(profile.rank);
  tagX +=
    drawMcBadge(ctx, tagX, badgeY, profile.rank ?? 'Oyuncu', {
      fill: hasRank ? MC.goldBg : MC.panel,
      border: hasRank ? MC.gold : MC.bevelLight,
      textColor: hasRank ? MC.gold : MC.textSecondary,
      height: 36,
    }) + 16;

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'middle';
  const subMeta = profile.team ? `Klan: ${profile.team}` : 'TeSMP Wrapped';
  drawMcText(
    ctx,
    truncateText(ctx, subMeta, rightX + rightW - tagX),
    tagX,
    badgeY + 19,
    MC.textSecondary,
    'left',
    2
  );

  // Panel 1: Archetype Showcase
  const p1Y = badgeY + 36 + gap;
  const p1H = px(44); // 176 px
  drawBevelPanel(ctx, rightX, p1Y, rightW, p1H);

  const archSlot = px(20); // 80 px
  const archSlotX = rightX + px(7);
  const archSlotY = p1Y + Math.floor((p1H - archSlot) / 2);
  drawSlotWithIcon(ctx, stats.archetype.icon, archSlotX, archSlotY, archSlot, 4);

  const archTextX = archSlotX + archSlot + px(6);
  const archTextW = rightX + rightW - archTextX - px(6);

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'Oyuncu unvanı', archTextX, p1Y + px(7), MC.textSecondary, 'left', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  let titleText = stats.archetype.title;
  if (ctx.measureText(titleText).width > archTextW) {
    setMcFont(ctx, px(9), 700); // 36 px fallback for longer titles like Shard Koleksiyoncusu
    titleText = truncateText(ctx, titleText, archTextW);
  }
  drawMcText(ctx, titleText, archTextX, p1Y + px(7) + 28, MC.gold, 'left', 4);

  setMcFont(ctx, FONT_SIZE.label, 400);
  drawMcText(
    ctx,
    truncateText(ctx, stats.archetype.tagline, archTextW),
    archTextX,
    p1Y + px(7) + 84,
    MC.textSecondary,
    'left',
    2
  );

  // Panel 2: Time Summary (Toplam süre + #rank | Günlük ortalama)
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, rightX, p2Y, rightW, p2H);

  const padX = px(6);
  const colGap = px(5);
  const colW = Math.floor((rightW - padX * 2 - colGap) / 2);
  const slotSize = px(16); // 64 px
  const slotY = p2Y + Math.floor((p2H - slotSize) / 2);

  drawSlotCell(ctx, {
    x: rightX + padX,
    y: slotY,
    colW,
    slotSize,
    icon: ICONS_16.clock,
    label: 'Toplam süre',
    value: formatPlaytime(profile.playtime_seconds),
    rankPlace: profile.places?.playtime,
  });

  drawSlotCell(ctx, {
    x: rightX + padX + colW + colGap,
    y: slotY,
    colW,
    slotSize,
    icon: ICONS_16.star,
    label: 'Günlük ortalama',
    value: formatPlaytime(stats.dailyAvgSeconds),
  });

  const percentileNote =
    stats.bestRank?.percentile != null && stats.bestRank.percentile <= 10
      ? `  ·  ${stats.bestRank.label} ilk %${formatDecimal(stats.bestRank.percentile, 1)}`
      : '';
  drawSlideFooter(
    ctx,
    `İlk giriş: ${formatDateTr(profile.first_seen_at)}  ·  ${formatInt(stats.daysOnServer)}. gün${percentileNote}`,
    1
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// Slide 3 / 6 — Savaş & PvP
// ============================================================================

function renderCombatSlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const contentW = SLIDE_WIDTH - gap * 2;
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'tesmp.net', SLIDE_WIDTH - gap, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(ctx, 'Savaş özeti', gap, gap, MC.text, 'left', 4);

  const subY = gap + FONT_SIZE.hero + 10;
  setMcFont(ctx, FONT_SIZE.label, 400);
  const subText = profile.rank ? `${profile.name}  ·  ${profile.rank}` : profile.name;
  drawMcText(ctx, subText, gap, subY, MC.textSecondary, 'left', 2);

  if (profile.bounty_minor != null && profile.bounty_minor > 0) {
    const bountyNote = `Aktif ödül: ${formatMoney(profile.bounty_minor)}`;
    setMcFont(ctx, FONT_SIZE.label, 700);
    drawMcText(ctx, bountyNote, SLIDE_WIDTH - gap, subY, MC.red, 'right', 2);
  }

  // Panel 1: PvP Big 3 (Öldürme + #rank | Ölüm | KDR + #rank)
  const p1Y = subY + FONT_SIZE.label + gap;
  const p1H = px(48); // 192 px
  drawBevelPanel(ctx, gap, p1Y, contentW, p1H);

  const padX = px(7);
  const colW = Math.floor((contentW - padX * 2) / 3);
  const kdrColor = stats.computedKdr >= 1 ? MC.green : MC.red;
  const pvpSlot = px(14); // 56 px

  const pvpItems: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    color: string;
    rankPlace?: number;
  }> = [
    {
      icon: ICONS_16.sword,
      label: 'Öldürme',
      value: formatInt(profile.kills),
      color: MC.text,
      rankPlace: profile.places?.kills,
    },
    {
      icon: ICONS_16.skull,
      label: 'Ölüm',
      value: formatInt(profile.deaths),
      color: MC.text,
    },
    {
      icon: ICONS_16.star,
      label: 'KDR',
      value: formatDecimal(stats.computedKdr, 2),
      color: kdrColor,
      rankPlace: profile.places?.kdr,
    },
  ];

  pvpItems.forEach((item, idx) => {
    const cx = gap + padX + idx * colW;
    const slotTop = p1Y + px(7);
    drawSlotWithIcon(ctx, item.icon, cx, slotTop, pvpSlot, 2);

    const rankTag = formatRankTag(item.rankPlace);
    const labelX = cx + pvpSlot + 16;

    if (rankTag) {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'top';
      drawMcText(ctx, item.label, labelX, slotTop + 4, MC.textSecondary, 'left', 2);
      setMcFont(ctx, FONT_SIZE.label, item.rankPlace === 1 ? 700 : 400);
      drawMcText(
        ctx,
        rankTag,
        labelX,
        slotTop + 30,
        rankTagColor(item.rankPlace),
        'left',
        2
      );
    } else {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'middle';
      drawMcText(
        ctx,
        item.label,
        labelX,
        slotTop + Math.floor(pvpSlot / 2) + 1,
        MC.textSecondary,
        'left',
        2
      );
    }

    setMcFont(ctx, FONT_SIZE.hero, 700);
    ctx.textBaseline = 'top';
    let val = item.value;
    if (ctx.measureText(val).width > colW - 20) {
      setMcFont(ctx, px(8), 700);
      val = truncateText(ctx, val, colW - 20);
    }
    drawMcText(ctx, val, cx, slotTop + pvpSlot + 20, item.color, 'left', 4);
  });

  // Panel 2: PvE & Tempo
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  const halfGap = px(7);
  const halfW = Math.floor((contentW - padX * 2 - halfGap) / 2);
  const slot64 = px(16); // 64 px
  const slotY = p2Y + Math.floor((p2H - slot64) / 2);

  const pveItems: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    rankPlace?: number;
  }> = [
    {
      icon: ICONS_16.creeper,
      label: 'Mob öldürme',
      value: formatInt(profile.mobs_killed),
      rankPlace: profile.places?.mobs_killed,
    },
    {
      icon: ICONS_16.clock,
      label: 'Saat başına mob',
      value: `${formatDecimal(stats.mobsPerHour, 1)} / sa`,
    },
  ];

  pveItems.forEach((item, idx) => {
    const cx = gap + padX + idx * (halfW + halfGap);
    drawSlotWithIcon(ctx, item.icon, cx, slotY, slot64, 3);
    const tx = cx + slot64 + 20;
    const tw = halfW - slot64 - 20;

    ctx.textBaseline = 'top';
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(ctx, item.label, tx, slotY, MC.textSecondary, 'left', 2);

    const rankTag = formatRankTag(item.rankPlace);
    if (rankTag) {
      const labelW = Math.ceil(ctx.measureText(item.label).width);
      setMcFont(ctx, FONT_SIZE.label, item.rankPlace === 1 ? 700 : 400);
      drawMcText(
        ctx,
        `· ${rankTag}`,
        tx + labelW + 10,
        slotY,
        rankTagColor(item.rankPlace),
        'left',
        2
      );
    }

    setMcFont(ctx, FONT_SIZE.hero, 700);
    let val = item.value;
    if (ctx.measureText(val).width > tw) {
      setMcFont(ctx, FONT_SIZE.value, 700);
      val = truncateText(ctx, val, tw);
    }
    drawMcText(ctx, val, tx, slotY + 26, MC.text, 'left', 4);
  });

  drawSlideFooter(ctx, stats.combatNote, 2);

  return canvas.toBuffer('image/png');
}

// ============================================================================
// Slide 4 / 6 — Dünya & Emek
// ============================================================================

function renderWorldSlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const contentW = SLIDE_WIDTH - gap * 2;
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'tesmp.net', SLIDE_WIDTH - gap, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(ctx, 'Dünya ve emek', gap, gap, MC.text, 'left', 4);

  const subY = gap + FONT_SIZE.hero + 10;
  setMcFont(ctx, FONT_SIZE.label, 400);
  const subText = profile.rank ? `${profile.name}  ·  ${profile.rank}` : profile.name;
  drawMcText(ctx, subText, gap, subY, MC.textSecondary, 'left', 2);

  // Panel 1: Kırılan blok & Koyulan blok (with global #rank!)
  const p1Y = subY + FONT_SIZE.label + gap;
  const p1H = px(52); // 208 px
  drawBevelPanel(ctx, gap, p1Y, contentW, p1H);

  const padX = px(7);
  const colGap = px(7);
  const colW = Math.floor((contentW - padX * 2 - colGap) / 2);
  const slot64 = px(16); // 64 px

  const brokenMeta =
    stats.brokenShulkers > 0
      ? `${formatInt(stats.brokenStacks)} stack  ·  ${formatInt(stats.brokenShulkers)} shulker`
      : `${formatInt(stats.brokenStacks)} stack`;
  const placedMeta = `${formatInt(stats.placedStacks)} stack`;

  const blockCols: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    note: string;
    rankPlace?: number;
  }> = [
    {
      icon: ICONS_16.pickaxe,
      label: 'Kırılan blok',
      value: formatInt(profile.blocks_broken),
      note: brokenMeta,
      rankPlace: profile.places?.blocks_broken,
    },
    {
      icon: ICONS_16.grass,
      label: 'Koyulan blok',
      value: formatInt(profile.blocks_placed),
      note: placedMeta,
      rankPlace: profile.places?.blocks_placed,
    },
  ];

  blockCols.forEach((col, idx) => {
    const cx = gap + padX + idx * (colW + colGap);
    const sy = p1Y + px(7);
    drawSlotWithIcon(ctx, col.icon, cx, sy, slot64, 3);

    const tx = cx + slot64 + 18;
    const tw = colW - slot64 - 18;

    ctx.textBaseline = 'top';
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(ctx, col.label, tx, sy + 2, MC.textSecondary, 'left', 2);

    const rankTag = formatRankTag(col.rankPlace);
    if (rankTag) {
      const labelW = Math.ceil(ctx.measureText(col.label).width);
      setMcFont(ctx, FONT_SIZE.label, col.rankPlace === 1 ? 700 : 400);
      drawMcText(
        ctx,
        `· ${rankTag}`,
        tx + labelW + 10,
        sy + 2,
        rankTagColor(col.rankPlace),
        'left',
        2
      );
    }

    setMcFont(ctx, FONT_SIZE.hero, 700);
    let val = col.value;
    if (ctx.measureText(val).width > tw) {
      setMcFont(ctx, FONT_SIZE.value, 700);
      val = truncateText(ctx, val, tw);
    }
    drawMcText(ctx, val, tx, sy + 28, MC.text, 'left', 4);

    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(
      ctx,
      truncateText(ctx, col.note, colW),
      cx,
      p1Y + p1H - px(7) - FONT_SIZE.label,
      MC.textSecondary,
      'left',
      2
    );
  });

  // Panel 2: Tempo
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  const slotY = p2Y + Math.floor((p2H - slot64) / 2);
  const tempoCols = [
    {
      icon: ICONS_16.clock,
      label: 'Saat başına blok',
      value: `${formatInt(stats.blocksPerHour)} / sa`,
    },
    {
      icon: ICONS_16.emerald,
      label: 'Toplam blok işlemi',
      value: formatInt(stats.totalBlocks),
    },
  ];

  tempoCols.forEach((col, idx) => {
    const cx = gap + padX + idx * (colW + colGap);
    drawSlotWithIcon(ctx, col.icon, cx, slotY, slot64, 3);

    const tx = cx + slot64 + 18;
    const tw = colW - slot64 - 18;

    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(ctx, col.label, tx, slotY + 2, MC.textSecondary, 'left', 2);

    setMcFont(ctx, FONT_SIZE.value, 700);
    drawMcText(
      ctx,
      truncateText(ctx, col.value, tw),
      tx,
      slotY + 30,
      MC.text,
      'left',
      3
    );
  });

  drawSlideFooter(
    ctx,
    `Sunucuda ${formatInt(stats.daysOnServer)} gün  ·  Günlük ortalama ${formatPlaytime(stats.dailyAvgSeconds)}`,
    3
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// Slide 5 / 6 — Ekonomi, Ödül & Piyasa (tesmp.me)
// ============================================================================

function renderEconomySlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const contentW = SLIDE_WIDTH - gap * 2;
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(ctx, 'tesmp.me', SLIDE_WIDTH - gap, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(ctx, 'Ekonomi ve piyasa', gap, gap, MC.text, 'left', 4);

  const subY = gap + FONT_SIZE.hero + 10;
  setMcFont(ctx, FONT_SIZE.label, 400);
  const subParts = [profile.name];
  if (profile.rank) subParts.push(profile.rank);
  if (profile.team) subParts.push(`Klan: ${profile.team}`);
  drawMcText(
    ctx,
    truncateText(ctx, subParts.join('  ·  '), contentW),
    gap,
    subY,
    MC.textSecondary,
    'left',
    2
  );

  // Panel 1: Wealth Big 2 (Para | Shard with exact tesmp.me ranks!)
  const p1Y = subY + FONT_SIZE.label + gap;
  const p1H = px(52); // 208 px
  drawBevelPanel(ctx, gap, p1Y, contentW, p1H);

  const padX = px(7);
  const colGap = px(7);
  const colW = Math.floor((contentW - padX * 2 - colGap) / 2);
  const slot64 = px(16); // 64 px

  const moneyVal =
    profile.money_minor != null ? formatMoney(profile.money_minor) : 'Veri yok';
  const moneyRank = profile.places?.money;
  const moneyNote =
    moneyRank != null
      ? `Para sıralaması: #${formatInt(moneyRank)}`
      : profile.money_minor != null
        ? 'Sunucu bakiyesi'
        : 'Henüz bakiye kaydı yok';

  const shardVal =
    profile.shards != null ? formatInt(profile.shards) : 'Veri yok';
  const shardRank = profile.places?.shard;
  const shardNote =
    shardRank != null
      ? `Shard sıralaması: #${formatInt(shardRank)}`
      : profile.shards != null
        ? 'Toplam shard bakiyesi'
        : 'Henüz shard kaydı yok';

  const wealthCols = [
    {
      icon: ICONS_16.coin,
      label: 'Para',
      value: moneyVal,
      valueColor: profile.money_minor != null ? MC.text : MC.textSecondary,
      note: moneyNote,
      noteColor: moneyRank === 1 ? MC.gold : MC.textSecondary,
      rankPlace: moneyRank,
    },
    {
      icon: ICONS_16.shard,
      label: 'Shard',
      value: shardVal,
      valueColor: profile.shards != null ? MC.text : MC.textSecondary,
      note: shardNote,
      noteColor: shardRank === 1 ? MC.gold : MC.textSecondary,
      rankPlace: shardRank,
    },
  ];

  wealthCols.forEach((col, idx) => {
    const cx = gap + padX + idx * (colW + colGap);
    const sy = p1Y + px(7);
    drawSlotWithIcon(ctx, col.icon, cx, sy, slot64, 3);

    const tx = cx + slot64 + 18;
    const tw = colW - slot64 - 18;

    ctx.textBaseline = 'top';
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(ctx, col.label, tx, sy + 2, MC.textSecondary, 'left', 2);

    setMcFont(ctx, FONT_SIZE.hero, 700);
    let val = col.value;
    if (ctx.measureText(val).width > tw) {
      setMcFont(ctx, FONT_SIZE.value, 700);
      val = truncateText(ctx, val, tw);
    }
    drawMcText(ctx, val, tx, sy + 28, col.valueColor, 'left', 4);

    setMcFont(ctx, FONT_SIZE.label, col.rankPlace === 1 ? 700 : 400);
    drawMcText(
      ctx,
      truncateText(ctx, col.note, colW),
      cx,
      p1Y + p1H - px(7) - FONT_SIZE.label,
      col.noteColor,
      'left',
      2
    );
  });

  // Panel 2: Active Bounty & Live Market / Clan
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  const slotY = p2Y + Math.floor((p2H - slot64) / 2);

  const hasBounty = profile.bounty_minor != null && profile.bounty_minor > 0;
  const bountyRankStr =
    profile.places?.bounty != null ? ` (#${formatInt(profile.places.bounty)})` : '';
  const bountyLabel = hasBounty
    ? `Kelle ödülü${bountyRankStr}`
    : 'Kelle ödülü';
  const bountyVal = hasBounty
    ? formatMoney(profile.bounty_minor ?? 0)
    : 'Aktif ödül yok';

  const listingsCount = profile.active_listings_count ?? 0;
  const ordersCount = profile.active_orders_count ?? 0;
  const hasMarket = listingsCount > 0 || ordersCount > 0;

  let rightSlot: {
    icon: Sprite16;
    label: string;
    value: string;
    color: string;
  };
  if (hasMarket) {
    const parts: string[] = [];
    if (listingsCount > 0) parts.push(`${formatInt(listingsCount)} ihale`);
    if (ordersCount > 0) parts.push(`${formatInt(ordersCount)} sipariş`);
    const labelSuffix =
      listingsCount > 0 && (profile.active_listings_value_minor ?? 0) > 0
        ? ` (${formatCompactMinorMoney(profile.active_listings_value_minor ?? 0)})`
        : '';
    rightSlot = {
      icon: ICONS_16.emerald,
      label: `Canlı piyasa${labelSuffix}`,
      value: parts.join(' · '),
      color: MC.green,
    };
  } else if (profile.team) {
    const memberInfo =
      profile.team_member_count && profile.team_member_count > 1
        ? `${profile.team} (${formatInt(profile.team_member_count)} üye)`
        : profile.team;
    rightSlot = {
      icon: ICONS_16.book,
      label: 'Klan',
      value: memberInfo,
      color: MC.text,
    };
  } else {
    rightSlot = {
      icon: ICONS_16.emerald,
      label: 'Canlı piyasa',
      value: 'Aktif ilan yok',
      color: MC.textSecondary,
    };
  }

  const bottomCols = [
    {
      icon: ICONS_16.skull,
      label: bountyLabel,
      value: bountyVal,
      color: hasBounty ? MC.red : MC.textSecondary,
    },
    rightSlot,
  ];

  bottomCols.forEach((col, idx) => {
    const cx = gap + padX + idx * (colW + colGap);
    drawSlotWithIcon(ctx, col.icon, cx, slotY, slot64, 3);

    const tx = cx + slot64 + 18;
    const tw = colW - slot64 - 18;

    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      truncateText(ctx, col.label, tw),
      tx,
      slotY + 2,
      MC.textSecondary,
      'left',
      2
    );

    setMcFont(ctx, FONT_SIZE.value, 700);
    let val = col.value;
    if (ctx.measureText(val).width > tw) {
      setMcFont(ctx, px(6), 700);
      val = truncateText(ctx, val, tw);
    }
    drawMcText(ctx, val, tx, slotY + 30, col.color, 'left', 3);
  });

  drawSlideFooter(ctx, stats.economyNote, 4);

  return canvas.toBuffer('image/png');
}

// ============================================================================
// Slide 6 / 6 — Paylaşılabilir Özet Kartı
// ============================================================================

function renderSummarySlide(
  profile: TesmpPlayerProfile,
  stats: WrappedStats,
  skinImage: Image | null
): Buffer {
  const { canvas, ctx } = createMcCanvas(SLIDE_WIDTH, SLIDE_HEIGHT);
  drawBackground(ctx, SLIDE_WIDTH, SLIDE_HEIGHT);

  const gap = px(6); // 24 px
  const leftW = px(76); // 304 px
  const rightX = gap + leftW + gap; // 352 px
  const rightW = SLIDE_WIDTH - rightX - gap; // 704 px
  const panelsBottom = SLIDE_HEIGHT - gap - FONT_SIZE.label - gap;

  drawSkinStagePanel(ctx, skinImage, gap, gap, leftW, panelsBottom - gap, {
    text: stats.archetype.title,
    fill: MC.goldBg,
    border: MC.gold,
    textColor: MC.gold,
  });

  // Header
  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, rightX + rightW, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(
    ctx,
    truncateText(ctx, profile.name, rightW - brandW - 20),
    rightX,
    gap,
    MC.text,
    'left',
    4
  );

  const badgeY = gap + FONT_SIZE.hero + 12;
  let tagX = rightX;
  const hasRank = Boolean(profile.rank);
  tagX +=
    drawMcBadge(ctx, tagX, badgeY, profile.rank ?? 'Oyuncu', {
      fill: hasRank ? MC.goldBg : MC.panel,
      border: hasRank ? MC.gold : MC.bevelLight,
      textColor: hasRank ? MC.gold : MC.textSecondary,
      height: 36,
    }) + 16;

  let badgeRightLimit = rightX + rightW;
  if (profile.bounty_minor != null && profile.bounty_minor > 0) {
    const bountyLabel = `Ödül: ${formatMoney(profile.bounty_minor)}`;
    setMcFont(ctx, FONT_SIZE.label, 700);
    const estW = Math.ceil(ctx.measureText(bountyLabel).width) + 24;
    const bx = rightX + rightW - estW;
    drawMcBadge(ctx, bx, badgeY, bountyLabel, {
      fill: MC.redBg,
      border: MC.red,
      textColor: MC.red,
      height: 36,
    });
    badgeRightLimit = bx - 16;
  }

  if (badgeRightLimit > tagX + 40) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    const metaRight = profile.team ? `Klan: ${profile.team}` : 'TeSMP Wrapped';
    drawMcText(
      ctx,
      truncateText(ctx, metaRight, badgeRightLimit - tagX),
      tagX,
      badgeY + 19,
      MC.textSecondary,
      'left',
      2
    );
  }

  // Panel 1: Top 4 Headline Stats (2x2 grid including tesmp.me Para!)
  const p1Y = badgeY + 36 + gap;
  const p1H = px(58); // 232 px
  drawBevelPanel(ctx, rightX, p1Y, rightW, p1H);

  const padX = px(6);
  const padY = px(7);
  const colGap = px(5);
  const colW = Math.floor((rightW - padX * 2 - colGap) / 2);
  const rowGap = px(6);
  const slot64 = px(16); // 64 px
  const kdrColor = stats.computedKdr >= 1 ? MC.green : MC.red;

  const summaryGrid: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    color: string;
    rankPlace?: number;
  }> = [
    {
      icon: ICONS_16.clock,
      label: 'Oyun süresi',
      value: formatPlaytime(profile.playtime_seconds),
      color: MC.text,
      rankPlace: profile.places?.playtime,
    },
    {
      icon: ICONS_16.star,
      label: 'KDR',
      value: formatDecimal(stats.computedKdr, 2),
      color: kdrColor,
      rankPlace: profile.places?.kdr,
    },
    {
      icon: ICONS_16.pickaxe,
      label: 'Kırılan blok',
      value: formatInt(profile.blocks_broken),
      color: MC.text,
      rankPlace: profile.places?.blocks_broken,
    },
    profile.money_minor != null
      ? {
          icon: ICONS_16.coin,
          label: 'Para',
          value: formatMoney(profile.money_minor),
          color: MC.text,
          rankPlace: profile.places?.money,
        }
      : {
          icon: ICONS_16.creeper,
          label: 'Mob öldürme',
          value: formatInt(profile.mobs_killed),
          color: MC.text,
          rankPlace: profile.places?.mobs_killed,
        },
  ];

  summaryGrid.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + padX + col * (colW + colGap);
    const sy = p1Y + padY + row * (slot64 + rowGap);

    drawSlotCell(ctx, {
      x: sx,
      y: sy,
      colW,
      slotSize: slot64,
      icon: item.icon,
      label: item.label,
      value: item.value,
      valueColor: item.color,
      rankPlace: item.rankPlace,
    });
  });

  // Panel 2: Bottom Highlights (Shard + En iyi sıralama!)
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, rightX, p2Y, rightW, p2H);

  const slotY = p2Y + Math.floor((p2H - slot64) / 2);

  const leftHighlight =
    profile.shards != null
      ? {
          icon: ICONS_16.shard,
          label: 'Shard',
          value: formatInt(profile.shards),
          rankPlace: profile.places?.shard,
          valueColor: MC.text,
        }
      : {
          icon: ICONS_16.sword,
          label: 'Öldürme',
          value: formatInt(profile.kills),
          rankPlace: profile.places?.kills,
          valueColor: MC.text,
        };

  const rightHighlight = stats.bestRank
    ? {
        icon: ICONS_16.emerald,
        label: 'En iyi sıra',
        value: `${stats.bestRank.label} #${formatInt(stats.bestRank.place)}`,
        valueColor: stats.bestRank.place === 1 ? MC.gold : MC.text,
      }
    : {
        icon: ICONS_16.grass,
        label: stats.brokenShulkers > 0 ? 'Kırılan shulker' : 'Kırılan stack',
        value:
          stats.brokenShulkers > 0
            ? `${formatInt(stats.brokenShulkers)} shulker`
            : `${formatInt(stats.brokenStacks)} stack`,
        valueColor: MC.text,
      };

  drawSlotCell(ctx, {
    x: rightX + padX,
    y: slotY,
    colW,
    slotSize: slot64,
    icon: leftHighlight.icon,
    label: leftHighlight.label,
    value: leftHighlight.value,
    valueColor: leftHighlight.valueColor,
    rankPlace: leftHighlight.rankPlace,
  });

  drawSlotCell(ctx, {
    x: rightX + padX + colW + colGap,
    y: slotY,
    colW,
    slotSize: slot64,
    icon: rightHighlight.icon,
    label: rightHighlight.label,
    value: rightHighlight.value,
    valueColor: rightHighlight.valueColor,
  });

  const footerLeft = profile.online
    ? `İlk giriş: ${formatDateTr(profile.first_seen_at)}`
    : `İlk giriş: ${formatDateTr(profile.first_seen_at)}  ·  Son görülme: ${formatRelativeTr(profile.last_seen_at)}`;
  drawSlideFooter(ctx, footerLeft, 5);

  return canvas.toBuffer('image/png');
}

/**
 * Renders all 6 Wrapped slides once so interactive Prev/Next switching in Discord is instant.
 */
export async function renderWrappedSlides(
  profile: TesmpPlayerProfile
): Promise<[Buffer, Buffer, Buffer, Buffer, Buffer, Buffer]> {
  const stats = computeWrappedStats(profile);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  return [
    renderIntroSlide(profile, stats, skinImage),
    renderArchetypeSlide(profile, stats, skinImage),
    renderCombatSlide(profile, stats),
    renderWorldSlide(profile, stats),
    renderEconomySlide(profile, stats),
    renderSummarySlide(profile, stats, skinImage),
  ];
}

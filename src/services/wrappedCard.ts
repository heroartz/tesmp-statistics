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

export interface RankHighlight {
  key: keyof TesmpPlayerPlaces;
  shortLabel: string;
  fullLabel: string;
  icon: Sprite16;
  place: number;
  total?: number;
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
  bestRank: RankHighlight | null;
  topRanks: RankHighlight[];
}

const RANK_META: Record<
  keyof TesmpPlayerPlaces,
  { short: string; full: string; icon: Sprite16 }
> = {
  money: { short: 'Para', full: 'Para', icon: ICONS_16.coin },
  shard: { short: 'Shard', full: 'Shard', icon: ICONS_16.shard },
  bounty: { short: 'Ödül', full: 'Kelle ödülü', icon: ICONS_16.skull },
  playtime: { short: 'Süre', full: 'Oyun süresi', icon: ICONS_16.clock },
  kills: { short: 'Kill', full: 'Öldürme', icon: ICONS_16.sword },
  deaths: { short: 'Ölüm', full: 'Ölüm', icon: ICONS_16.skull },
  kdr: { short: 'KDR', full: 'KDR', icon: ICONS_16.star },
  blocks_broken: { short: 'Kırılan', full: 'Kırılan blok', icon: ICONS_16.pickaxe },
  blocks_placed: { short: 'Koyulan', full: 'Koyulan blok', icon: ICONS_16.grass },
  mobs_killed: { short: 'Mob', full: 'Mob öldürme', icon: ICONS_16.creeper },
};

function computeTopRanks(profile: TesmpPlayerProfile): RankHighlight[] {
  const places = profile.places;
  if (!places) return [];

  const keys: Array<keyof TesmpPlayerPlaces> = [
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

  const items: RankHighlight[] = [];
  for (const key of keys) {
    const place = places[key];
    if (typeof place !== 'number' || place <= 0) continue;
    const total = profile.ranked_totals?.[key];
    const percentile =
      typeof total === 'number' && total > 0
        ? Math.max(0.1, (place / total) * 100)
        : undefined;
    const meta = RANK_META[key];
    items.push({
      key,
      shortLabel: meta.short,
      fullLabel: meta.full,
      icon: meta.icon,
      place,
      total,
      percentile,
    });
  }

  items.sort((a, b) => a.place - b.place);
  return items;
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

  const topRanks = computeTopRanks(profile);
  const bestRank = topRanks[0] ?? null;

  const moneyMinor = profile.money_minor ?? 0;
  const shards = profile.shards ?? 0;
  const bountyMinor = profile.bounty_minor ?? 0;
  const moneyPlace = profile.places?.money;
  const shardPlace = profile.places?.shard;
  const bountyPlace = profile.places?.bounty;
  const mobsPlace = profile.places?.mobs_killed;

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
  } else if (
    profile.mobs_killed >= 1_500 ||
    (mobsPlace != null && mobsPlace <= 500 && profile.mobs_killed >= 500)
  ) {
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
    combatNote = `Başına ${formatMoney(bountyMinor)} ödül konmuş, dikkatli ol!`;
  } else if (profile.kills === 0 && profile.deaths === 0) {
    combatNote = 'Henüz PvP savaşına girmedi.';
  } else if (profile.deaths === 0 && profile.kills > 0) {
    combatNote = 'Hiç ölmeden tüm savaşlardan sağ çıktı.';
  } else if (computedKdr >= 2) {
    combatNote = 'Savaş alanında net üstünlük kurdu.';
  } else if (computedKdr >= 1) {
    combatNote = 'Dengeli ve istikrarlı bir savaş performansı.';
  } else if (profile.kills === 0) {
    combatNote = 'PvP yerine PvE ve hayatta kalmaya odaklandı.';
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
  } else if (bestRank?.percentile != null) {
    economyNote = `${bestRank.fullLabel}: ${formatInt(bestRank.total ?? 0)} oyuncu içinde ilk %${formatDecimal(bestRank.percentile, 1)}.`;
  } else if (bestRank) {
    economyNote = `En güçlü kategorisi: ${bestRank.fullLabel} (#${formatInt(bestRank.place)}).`;
  } else {
    economyNote = 'TeSMP sıralamalarında yükselmeye devam ediyor.';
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
    topRanks,
  };
}

const SLIDE_WIDTH = CARD_WIDTH; // 1080 px
const SLIDE_HEIGHT = 620; // Uniform across all 6 slides so flipping never jumps

function formatRankTag(place?: number, compact = false): string | null {
  if (typeof place !== 'number' || place <= 0) return null;
  if (compact && place >= 1_000) {
    return `#${(place / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}K`;
  }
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
    rightTag?: string;
    rightTagColor?: string;
  }
): void {
  const {
    x,
    y,
    colW,
    slotSize,
    icon,
    label,
    value,
    valueColor,
    rankPlace,
    rightTag,
    rightTagColor,
  } = options;
  drawSlotWithIcon(ctx, icon, x, y, slotSize, 3);

  const tx = x + slotSize + 12;
  const tw = colW - slotSize - 12;

  ctx.textBaseline = 'top';
  setMcFont(ctx, FONT_SIZE.label, 400);
  const labelW = Math.ceil(ctx.measureText(label).width);

  let tagText = rightTag ?? formatRankTag(rankPlace);
  const tagBold = rankPlace === 1;
  const tagColor = rightTagColor ?? rankTagColor(rankPlace);
  let labelMaxW = tw;

  if (tagText) {
    setMcFont(ctx, FONT_SIZE.label, tagBold ? 700 : 400);
    let tagW = Math.ceil(ctx.measureText(tagText).width);

    if (labelW + tagW + 6 > tw && rankPlace && !rightTag) {
      const compactTag = formatRankTag(rankPlace, true);
      if (compactTag) {
        tagText = compactTag;
        tagW = Math.ceil(ctx.measureText(tagText).width);
      }
    }

    if (labelW + tagW + 6 <= tw) {
      drawMcText(ctx, tagText, tx + tw, y + 2, tagColor, 'right', 2);
      labelMaxW = tw - tagW - 6;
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

  // Panel 2: Opening Milestones (Sunucuda geçen | En iyi sıra + İlk %X)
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
    const pctTag =
      stats.bestRank.percentile != null && stats.bestRank.percentile <= 25
        ? `%${formatDecimal(stats.bestRank.percentile, 1)}`
        : undefined;
    drawSlotCell(ctx, {
      x: rightX + padX + colW + colGap,
      y: slotY,
      colW,
      slotSize,
      icon: ICONS_16.star,
      label: 'En iyi sıra',
      value: `${stats.bestRank.shortLabel} #${formatInt(stats.bestRank.place)}`,
      valueColor: stats.bestRank.place === 1 ? MC.gold : MC.text,
      rightTag: pctTag,
      rightTagColor:
        stats.bestRank.percentile != null && stats.bestRank.percentile <= 5
          ? MC.green
          : MC.textSecondary,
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
    setMcFont(ctx, px(9), 700);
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
    stats.bestRank?.percentile != null && stats.bestRank.percentile <= 25
      ? `  ·  ${stats.bestRank.shortLabel} ilk %${formatDecimal(stats.bestRank.percentile, 1)}`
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

  const mobPlace = profile.places?.mobs_killed;
  const mobTotal = profile.ranked_totals?.mobs_killed;
  const mobPct =
    mobPlace && mobTotal ? Math.max(0.1, (mobPlace / mobTotal) * 100) : null;
  const mobSuffix = mobPlace
    ? mobPct != null && mobPct <= 25
      ? `· #${formatInt(mobPlace)} (İlk %${formatDecimal(mobPct, 1)})`
      : `· #${formatInt(mobPlace)}`
    : null;

  const pveItems: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    inlineSuffix?: string | null;
    suffixColor?: string;
  }> = [
    {
      icon: ICONS_16.creeper,
      label: 'Mob öldürme',
      value: formatInt(profile.mobs_killed),
      inlineSuffix: mobSuffix,
      suffixColor: mobPlace === 1 ? MC.gold : MC.textSecondary,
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

    if (item.inlineSuffix) {
      const labelW = Math.ceil(ctx.measureText(item.label).width);
      const remW = tw - labelW - 10;
      if (remW > 40) {
        drawMcText(
          ctx,
          truncateText(ctx, item.inlineSuffix, remW),
          tx + labelW + 10,
          slotY,
          item.suffixColor ?? MC.textSecondary,
          'left',
          2
        );
      }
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

  // Panel 1: Kırılan blok & Koyulan blok (with inline #rank & stack/shulker)
  const p1Y = subY + FONT_SIZE.label + gap;
  const p1H = px(52); // 208 px
  drawBevelPanel(ctx, gap, p1Y, contentW, p1H);

  const padX = px(7);
  const colGap = px(7);
  const colW = Math.floor((contentW - padX * 2 - colGap) / 2);
  const slot64 = px(16); // 64 px

  const brokenPct =
    profile.places?.blocks_broken && profile.ranked_totals?.blocks_broken
      ? Math.max(
          0.1,
          (profile.places.blocks_broken / profile.ranked_totals.blocks_broken) * 100
        )
      : null;
  const placedPct =
    profile.places?.blocks_placed && profile.ranked_totals?.blocks_placed
      ? Math.max(
          0.1,
          (profile.places.blocks_placed / profile.ranked_totals.blocks_placed) * 100
        )
      : null;

  const brokenMeta =
    stats.brokenShulkers > 0
      ? `${formatInt(stats.brokenStacks)} stack  ·  ${formatInt(stats.brokenShulkers)} shulker`
      : brokenPct != null && brokenPct <= 30
        ? `${formatInt(stats.brokenStacks)} stack  ·  İlk %${formatDecimal(brokenPct, 1)}`
        : `${formatInt(stats.brokenStacks)} stack`;
  const placedMeta =
    placedPct != null && placedPct <= 30
      ? `${formatInt(stats.placedStacks)} stack  ·  İlk %${formatDecimal(placedPct, 1)}`
      : `${formatInt(stats.placedStacks)} stack`;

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
// Slide 5 / 6 — Ekonomi ve Sıralamalar (tesmp.me)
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
  drawMcText(ctx, 'Ekonomi ve sıralamalar', gap, gap, MC.text, 'left', 4);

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

  const padX = px(7);
  const col3Gap = px(5);
  const col3W = Math.floor((contentW - padX * 2 - col3Gap * 2) / 3);
  const slot48 = px(12); // 48 px

  // Panel 1: Ekonomi & Piyasa (3 equal columns: Para | Shard | Ödül / Piyasa)
  const p1Y = subY + FONT_SIZE.label + gap;
  const p1H = px(44); // 176 px
  drawBevelPanel(ctx, gap, p1Y, contentW, p1H);

  const hasMoney = profile.money_minor != null;
  const hasShards = profile.shards != null;
  const hasBounty = profile.bounty_minor != null && profile.bounty_minor > 0;
  const listingsCount = profile.active_listings_count ?? 0;
  const ordersCount = profile.active_orders_count ?? 0;
  const hasMarket = listingsCount > 0 || ordersCount > 0;

  let thirdCol: {
    icon: Sprite16;
    label: string;
    subRank?: string | null;
    subRankColor?: string;
    value: string;
    valueColor: string;
  };

  if (hasBounty) {
    const bRank = profile.places?.bounty;
    thirdCol = {
      icon: ICONS_16.skull,
      label: 'Kelle ödülü',
      subRank: bRank ? `#${formatInt(bRank)}` : `${formatInt(profile.bounty_count ?? 1)} teklif`,
      subRankColor: bRank === 1 ? MC.gold : MC.textSecondary,
      value: formatMoney(profile.bounty_minor ?? 0),
      valueColor: MC.red,
    };
  } else if (hasMarket) {
    const parts: string[] = [];
    if (listingsCount > 0) parts.push(`${formatInt(listingsCount)} ihale`);
    if (ordersCount > 0) parts.push(`${formatInt(ordersCount)} sipariş`);
    thirdCol = {
      icon: ICONS_16.emerald,
      label: 'Canlı piyasa',
      subRank:
        listingsCount > 0 && (profile.active_listings_value_minor ?? 0) > 0
          ? formatCompactMinorMoney(profile.active_listings_value_minor ?? 0)
          : 'Aktif',
      subRankColor: MC.textSecondary,
      value: parts.join(' · '),
      valueColor: MC.green,
    };
  } else if (profile.team && (profile.team_kill_place || profile.team_money_place)) {
    const tRank = profile.team_kill_place ?? profile.team_money_place;
    const tKind = profile.team_kill_place ? 'Kill sırası' : 'Para sırası';
    thirdCol = {
      icon: ICONS_16.book,
      label: `Klan ${tKind}`,
      subRank: profile.team,
      subRankColor: MC.textSecondary,
      value: `#${formatInt(tRank ?? 0)}`,
      valueColor: tRank === 1 ? MC.gold : MC.text,
    };
  } else {
    thirdCol = {
      icon: ICONS_16.emerald,
      label: 'Ödül ve piyasa',
      subRank: '0 ödül · 0 ilan',
      subRankColor: MC.textSecondary,
      value: 'Temiz sicil',
      valueColor: MC.textSecondary,
    };
  }

  const ecoCols = [
    {
      icon: ICONS_16.coin,
      label: 'Para',
      subRank: formatRankTag(profile.places?.money),
      subRankColor: rankTagColor(profile.places?.money),
      value: hasMoney ? formatMoney(profile.money_minor ?? 0) : 'Sıralama dışı',
      valueColor: hasMoney ? MC.text : MC.textSecondary,
    },
    {
      icon: ICONS_16.shard,
      label: 'Shard',
      subRank: formatRankTag(profile.places?.shard),
      subRankColor: rankTagColor(profile.places?.shard),
      value: hasShards ? formatInt(profile.shards ?? 0) : 'Sıralama dışı',
      valueColor: hasShards ? MC.text : MC.textSecondary,
    },
    thirdCol,
  ];

  ecoCols.forEach((col, idx) => {
    const cx = gap + padX + idx * (col3W + col3Gap);
    const slotTop = p1Y + px(6);
    drawSlotWithIcon(ctx, col.icon, cx, slotTop, slot48, 2);

    const lx = cx + slot48 + 12;
    const lw = col3W - slot48 - 12;

    if (col.subRank) {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'top';
      drawMcText(
        ctx,
        truncateText(ctx, col.label, lw),
        lx,
        slotTop + 2,
        MC.textSecondary,
        'left',
        2
      );
      setMcFont(ctx, FONT_SIZE.label, col.subRankColor === MC.gold ? 700 : 400);
      drawMcText(
        ctx,
        truncateText(ctx, col.subRank, lw),
        lx,
        slotTop + 26,
        col.subRankColor ?? MC.textSecondary,
        'left',
        2
      );
    } else {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'middle';
      drawMcText(
        ctx,
        truncateText(ctx, col.label, lw),
        lx,
        slotTop + Math.floor(slot48 / 2) + 1,
        MC.textSecondary,
        'left',
        2
      );
    }

    // Main value underneath
    const isShortNumeric = col.value.length <= 10 && col.valueColor !== MC.textSecondary;
    setMcFont(ctx, isShortNumeric ? px(9) : FONT_SIZE.value, 700);
    ctx.textBaseline = 'top';
    let valText = col.value;
    if (ctx.measureText(valText).width > col3W) {
      setMcFont(ctx, FONT_SIZE.value, 700);
      if (ctx.measureText(valText).width > col3W) {
        setMcFont(ctx, px(6), 700);
      }
      valText = truncateText(ctx, valText, col3W);
    }
    drawMcText(ctx, valText, cx, slotTop + slot48 + 20, col.valueColor, 'left', 3);
  });

  // Panel 2: En iyi 3 sunucu sıralaması (with exact Top % percentiles!)
  const p2Y = p1Y + p1H + gap;
  const p2H = panelsBottom - p2Y;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(
    ctx,
    'En iyi sunucu sıralamaları',
    gap + padX,
    p2Y + px(5),
    MC.textSecondary,
    'left',
    2
  );

  const top3 = stats.topRanks.slice(0, 3);
  if (top3.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Henüz sunucu sıralaması kaydı bulunmuyor.',
      gap + padX,
      p2Y + Math.floor(p2H / 2) + 12,
      MC.textSecondary,
      'left',
      2
    );
  } else {
    const slot64 = px(16); // 64 px
    const rowTop = p2Y + px(5) + FONT_SIZE.label + px(5);

    top3.forEach((rank, idx) => {
      const cx = gap + padX + idx * (col3W + col3Gap);
      drawSlotWithIcon(ctx, rank.icon, cx, rowTop, slot64, 3);

      const tx = cx + slot64 + 14;
      const tw = col3W - slot64 - 14;

      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'top';
      drawMcText(
        ctx,
        truncateText(ctx, rank.fullLabel, tw),
        tx,
        rowTop + 2,
        MC.textSecondary,
        'left',
        2
      );

      setMcFont(ctx, FONT_SIZE.value, 700);
      drawMcText(
        ctx,
        `#${formatInt(rank.place)}`,
        tx,
        rowTop + 30,
        rank.place === 1 ? MC.gold : MC.text,
        'left',
        3
      );

      const subLine =
        rank.percentile != null
          ? `İlk %${formatDecimal(rank.percentile, 1)}`
          : rank.place === 1
            ? 'Sunucu birincisi'
            : 'Aktif sıralama';
      setMcFont(ctx, FONT_SIZE.label, 400);
      drawMcText(
        ctx,
        subLine,
        cx,
        rowTop + slot64 + 14,
        rank.percentile != null && rank.percentile <= 5 ? MC.green : MC.textSecondary,
        'left',
        2
      );
    });
  }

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

  // Panel 1: Top 4 Headline Stats (2x2 grid)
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

  // Panel 2: Bottom Highlights (Shard/Koyulan blok + En iyi sıra + İlk %X)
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
      : profile.kills > 0
        ? {
            icon: ICONS_16.sword,
            label: 'Öldürme',
            value: formatInt(profile.kills),
            rankPlace: profile.places?.kills,
            valueColor: MC.text,
          }
        : {
            icon: ICONS_16.grass,
            label: 'Koyulan blok',
            value: formatInt(profile.blocks_placed),
            rankPlace: profile.places?.blocks_placed,
            valueColor: MC.text,
          };

  const rightHighlight = stats.bestRank
    ? {
        icon: ICONS_16.emerald,
        label: 'En iyi sıra',
        value: `${stats.bestRank.shortLabel} #${formatInt(stats.bestRank.place)}`,
        valueColor: stats.bestRank.place === 1 ? MC.gold : MC.text,
        rightTag:
          stats.bestRank.percentile != null && stats.bestRank.percentile <= 25
            ? `%${formatDecimal(stats.bestRank.percentile, 1)}`
            : undefined,
        rightTagColor:
          stats.bestRank.percentile != null && stats.bestRank.percentile <= 5
            ? MC.green
            : MC.textSecondary,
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
    rightTag: rightHighlight.rightTag,
    rightTagColor: rightHighlight.rightTagColor,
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

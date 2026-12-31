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
  type Sprite16,
} from './mcCanvas.js';
import {
  getPlayerBodyUrl,
  getPlayerHeadUrl,
  type TesmpPlayerPlaces,
  type TesmpPlayerProfile,
} from './tesmp.js';
import { formatCompactMinorMoney } from './tesmpMe.js';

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

const BEST_RANK_LABELS: Record<keyof TesmpPlayerPlaces, string> = {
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

function findBestRank(profile: TesmpPlayerProfile): {
  label: string;
  place: number;
  percentile?: number;
} | null {
  const places = profile.places;
  if (!places) return null;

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

  let best: { label: string; place: number; percentile?: number } | null = null;
  for (const key of keys) {
    const place = places[key];
    if (typeof place !== 'number' || place <= 0) continue;
    const total = profile.ranked_totals?.[key];
    const percentile =
      typeof total === 'number' && total > 0
        ? Math.max(0.1, (place / total) * 100)
        : undefined;
    if (!best || place < best.place) {
      best = { label: BEST_RANK_LABELS[key], place, percentile };
    }
  }
  return best;
}

interface GridStatCell {
  icon: Sprite16;
  label: string;
  value: string;
  rankPlace?: number;
  rightTag?: string;
  rightTagColor?: string;
  valueColor?: string;
}

function drawGridStatCell(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  cell: GridStatCell,
  x: number,
  y: number,
  colW: number,
  rowH: number,
  slotSize: number
): void {
  const slotY = y + Math.floor((rowH - slotSize) / 2);
  drawSlotWithIcon(ctx, cell.icon, x, slotY, slotSize, 3);

  const textX = x + slotSize + 12;
  const textMaxW = colW - slotSize - 12;

  ctx.textBaseline = 'top';
  setMcFont(ctx, FONT_SIZE.label, 400);
  const labelW = Math.ceil(ctx.measureText(cell.label).width);

  let tagText = cell.rightTag ?? formatRankTag(cell.rankPlace);
  const tagBold = cell.rankPlace === 1;
  const tagColor = cell.rightTagColor ?? rankTagColor(cell.rankPlace);

  let labelMaxW = textMaxW;
  if (tagText) {
    setMcFont(ctx, FONT_SIZE.label, tagBold ? 700 : 400);
    let tagW = Math.ceil(ctx.measureText(tagText).width);

    // If full 5-digit rank slightly exceeds available width, use compact form (#22,8K)
    if (labelW + tagW + 6 > textMaxW && cell.rankPlace && !cell.rightTag) {
      const compactTag = formatRankTag(cell.rankPlace, true);
      if (compactTag) {
        tagText = compactTag;
        tagW = Math.ceil(ctx.measureText(tagText).width);
      }
    }

    if (labelW + tagW + 6 <= textMaxW) {
      drawMcText(ctx, tagText, textX + textMaxW, slotY + 4, tagColor, 'right', 2);
      labelMaxW = textMaxW - tagW - 6;
    }
  }

  setMcFont(ctx, FONT_SIZE.label, 400);
  drawMcText(
    ctx,
    truncateText(ctx, cell.label, labelMaxW),
    textX,
    slotY + 4,
    MC.textSecondary,
    'left',
    2
  );

  setMcFont(ctx, FONT_SIZE.value, 700);
  let valStr = cell.value;
  if (ctx.measureText(valStr).width > textMaxW) {
    setMcFont(ctx, px(6), 700); // 24 px fallback for longer values
    if (ctx.measureText(valStr).width > textMaxW) {
      setMcFont(ctx, FONT_SIZE.label, 700); // 20 px fallback
    }
    valStr = truncateText(ctx, valStr, textMaxW);
  }
  drawMcText(ctx, valStr, textX, slotY + 32, cell.valueColor ?? MC.text, 'left', 3);
}

export async function renderPlayerCard(
  profile: TesmpPlayerProfile
): Promise<Buffer> {
  const hasMoney = profile.money_minor != null;
  const hasShards = profile.shards != null;
  const listingsCount = profile.active_listings_count ?? 0;
  const ordersCount = profile.active_orders_count ?? 0;
  const bestRank = findBestRank(profile);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px equal outer margin & panel gap everywhere

  const leftW = px(76); // 304 px
  const rightX = gap + leftW + gap; // 352 px
  const rightW = WIDTH - rightX - gap; // 704 px

  // Header block on right top: Name (44px) + 12px + Rank badge (36px) = 92px
  const headerY = gap;
  const badgeY = headerY + FONT_SIZE.hero + 12;
  const headerBottom = badgeY + 36;

  // Panel 1 (PvP): 3 equal columns (Öldürme, Ölüm, KDR) with BIGGEST numbers (44px)
  const pvpY = headerBottom + gap;
  const pvpH = px(40); // 160 px

  // Panel 2 (Dünya): 2x2 grid
  const worldY = pvpY + pvpH + gap;
  const gridRowH = px(20); // 80 px
  const gridRowGap = px(5); // 20 px
  const gridPadY = px(6); // 24 px
  const worldH = gridPadY * 2 + gridRowH * 2 + gridRowGap; // 228 px

  // Panel 3 (Ekonomi & Piyasa): ALWAYS visible for every player!
  let marketValue: string;
  let marketColor: string;
  if (listingsCount > 0 && ordersCount > 0) {
    marketValue = `${formatInt(listingsCount)} ihale · ${formatInt(ordersCount)} sip.`;
    marketColor = MC.green;
  } else if (listingsCount > 0) {
    const valSuffix =
      (profile.active_listings_value_minor ?? 0) > 0
        ? ` (${formatCompactMinorMoney(profile.active_listings_value_minor ?? 0)})`
        : '';
    marketValue = `${formatInt(listingsCount)} ihale${valSuffix}`;
    marketColor = MC.green;
  } else if (ordersCount > 0) {
    marketValue = `${formatInt(ordersCount)} sipariş`;
    marketColor = MC.green;
  } else {
    marketValue = 'Aktif ilan yok';
    marketColor = MC.textSecondary;
  }

  const bestRankCell: GridStatCell = bestRank
    ? {
        icon: ICONS_16.star,
        label: 'En iyi sıra',
        value: `${bestRank.label} #${formatInt(bestRank.place)}`,
        valueColor: bestRank.place === 1 ? MC.gold : MC.text,
        rightTag:
          bestRank.percentile != null && bestRank.percentile <= 25
            ? `%${formatDecimal(bestRank.percentile, 1)}`
            : undefined,
        rightTagColor:
          bestRank.percentile != null && bestRank.percentile <= 5
            ? MC.green
            : MC.textSecondary,
      }
    : {
        icon: ICONS_16.skull,
        label: 'Kelle ödülü',
        value:
          profile.bounty_minor != null && profile.bounty_minor > 0
            ? formatMoney(profile.bounty_minor)
            : 'Aktif ödül yok',
        valueColor:
          profile.bounty_minor != null && profile.bounty_minor > 0
            ? MC.red
            : MC.textSecondary,
      };

  const ecoCells: GridStatCell[] = [
    {
      icon: ICONS_16.coin,
      label: 'Para',
      value: hasMoney ? formatMoney(profile.money_minor ?? 0) : 'Sıralama dışı',
      valueColor: hasMoney ? MC.text : MC.textSecondary,
      rankPlace: profile.places?.money,
    },
    {
      icon: ICONS_16.shard,
      label: 'Shard',
      value: hasShards ? formatInt(profile.shards ?? 0) : 'Sıralama dışı',
      valueColor: hasShards ? MC.text : MC.textSecondary,
      rankPlace: profile.places?.shard,
    },
    {
      icon: ICONS_16.emerald,
      label: 'Canlı piyasa',
      value: marketValue,
      valueColor: marketColor,
    },
    bestRankCell,
  ];

  const ecoY = worldY + worldH + gap;
  const ecoH = gridPadY * 2 + gridRowH * 2 + gridRowGap; // 228 px

  const panelsBottom = ecoY + ecoH;
  const footerY = panelsBottom + gap;
  const HEIGHT = footerY + FONT_SIZE.label + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawBackground(ctx, WIDTH, HEIGHT);

  // ==========================================================================
  // 1. Left Skin Panel (Character + 2-step sharp pixel podium + status below)
  // ==========================================================================
  const skinPanelH = panelsBottom - gap;
  drawBevelPanel(ctx, gap, gap, leftW, skinPanelH);

  const stageCx = gap + Math.floor(leftW / 2);
  const statusBadgeH = 36;
  const statusBadgeY = gap + skinPanelH - px(6) - statusBadgeH;

  const availableTop = gap + px(5);
  const availableBottom = statusBadgeY - px(4);
  const availableH = availableBottom - availableTop;

  const podiumScale = 0.92;
  const podiumBottomOffset = Math.round(116 * podiumScale);
  const skinH = Math.min(368, availableH - podiumBottomOffset - 8);
  const totalAssemblyH = skinH - 14 + podiumBottomOffset;
  const assemblyTopY = availableTop + Math.floor((availableH - totalAssemblyH) / 2);
  const podiumTopCy = assemblyTopY + skinH - 14;

  drawTwoStepPixelPodium(ctx, stageCx, podiumTopCy, podiumScale);

  if (skinImage) {
    const aspect = skinImage.width / skinImage.height;
    const drawW = Math.round(skinH * aspect);
    const skinX = Math.round(stageCx - drawW / 2);
    const skinY = Math.round(podiumTopCy + 14 - skinH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, drawW, skinH);
  }

  const statusText = profile.online ? 'Çevrimiçi' : 'Çevrimdışı';
  setMcFont(ctx, FONT_SIZE.label, 700);
  const estStatusW = Math.ceil(ctx.measureText(statusText).width) + 40;
  drawMcBadge(
    ctx,
    Math.round(stageCx - estStatusW / 2),
    statusBadgeY,
    statusText,
    {
      fill: profile.online ? MC.greenBg : MC.bg,
      border: profile.online ? MC.green : MC.bevelLight,
      textColor: profile.online ? MC.green : MC.textSecondary,
      dotColor: profile.online ? MC.green : MC.textSecondary,
      height: statusBadgeH,
    }
  );

  // ==========================================================================
  // 2. Right Top Header: Big Username + tesmp.net + Rank + Clan + Bounty badge
  // ==========================================================================
  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, rightX + rightW, headerY + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(
    ctx,
    truncateText(ctx, profile.name, rightW - brandW - 20),
    rightX,
    headerY,
    MC.text,
    'left',
    4
  );

  let tagX = rightX;
  const rankLabel = profile.rank ? profile.rank : 'Oyuncu';
  const hasRank = Boolean(profile.rank);
  tagX +=
    drawMcBadge(ctx, tagX, badgeY, rankLabel, {
      fill: hasRank ? MC.goldBg : MC.panel,
      border: hasRank ? MC.gold : MC.bevelLight,
      textColor: hasRank ? MC.gold : MC.textSecondary,
      height: 36,
    }) + 16;

  let badgeRowRightLimit = rightX + rightW;
  if (profile.bounty_minor != null && profile.bounty_minor > 0) {
    const bountyRank = profile.places?.bounty === 1 ? ' #1' : '';
    const bountyLabel = `Ödül: ${formatMoney(profile.bounty_minor)}${bountyRank}`;
    setMcFont(ctx, FONT_SIZE.label, 700);
    const estBountyW = Math.ceil(ctx.measureText(bountyLabel).width) + 24;
    const bountyX = rightX + rightW - estBountyW;
    drawMcBadge(ctx, bountyX, badgeY, bountyLabel, {
      fill: MC.redBg,
      border: MC.red,
      textColor: MC.red,
      height: 36,
    });
    badgeRowRightLimit = bountyX - 16;
  }

  if (profile.team && badgeRowRightLimit > tagX + 40) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    const clanLabel =
      profile.team_member_count && profile.team_member_count > 1
        ? `Klan: ${profile.team} (${formatInt(profile.team_member_count)})`
        : `Klan: ${profile.team}`;
    drawMcText(
      ctx,
      truncateText(ctx, clanLabel, badgeRowRightLimit - tagX),
      tagX,
      badgeY + 19,
      MC.textSecondary,
      'left',
      2
    );
  }

  // ==========================================================================
  // 3. Panel 1 (PvP): 3 equal columns — Öldürme | Ölüm | KDR (BIGGEST numbers)
  // ==========================================================================
  drawBevelPanel(ctx, rightX, pvpY, rightW, pvpH);

  const pvpPadX = px(6); // 24 px
  const pvpColW = Math.floor((rightW - pvpPadX * 2) / 3);
  const computedKdr = profile.deaths === 0 ? profile.kills : profile.kdr;
  const kdrColor = computedKdr >= 1 ? MC.green : MC.red;

  const pvpStats: Array<{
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
      value: formatDecimal(computedKdr, 2),
      color: kdrColor,
      rankPlace: profile.places?.kdr,
    },
  ];

  const pvpSlotSize = px(12); // 48 px
  pvpStats.forEach((stat, idx) => {
    const cx = rightX + pvpPadX + idx * pvpColW;
    const colMaxW = pvpColW - 12;
    const slotTop = pvpY + px(6);

    drawSlotWithIcon(ctx, stat.icon, cx, slotTop, pvpSlotSize, 2);

    const rankTag = formatRankTag(stat.rankPlace);
    const labelX = cx + pvpSlotSize + 12;
    const labelMaxW = colMaxW - pvpSlotSize - 12;

    if (rankTag) {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'top';
      drawMcText(
        ctx,
        truncateText(ctx, stat.label, labelMaxW),
        labelX,
        slotTop + 2,
        MC.textSecondary,
        'left',
        2
      );
      setMcFont(ctx, FONT_SIZE.label, stat.rankPlace === 1 ? 700 : 400);
      drawMcText(
        ctx,
        truncateText(ctx, rankTag, labelMaxW),
        labelX,
        slotTop + 26,
        rankTagColor(stat.rankPlace),
        'left',
        2
      );
    } else {
      setMcFont(ctx, FONT_SIZE.label, 400);
      ctx.textBaseline = 'middle';
      drawMcText(
        ctx,
        truncateText(ctx, stat.label, labelMaxW),
        labelX,
        slotTop + Math.floor(pvpSlotSize / 2) + 1,
        MC.textSecondary,
        'left',
        2
      );
    }

    setMcFont(ctx, FONT_SIZE.hero, 700);
    ctx.textBaseline = 'top';
    let valText = stat.value;
    if (ctx.measureText(valText).width > colMaxW) {
      setMcFont(ctx, px(8), 700);
      valText = truncateText(ctx, valText, colMaxW);
    }
    drawMcText(ctx, valText, cx, slotTop + pvpSlotSize + 16, stat.color, 'left', 4);
  });

  // ==========================================================================
  // 4. Panel 2 (Dünya): 2x2 grid with recessed inventory slots + global ranks
  // ==========================================================================
  drawBevelPanel(ctx, rightX, worldY, rightW, worldH);

  const gridPadX = px(6); // 24 px
  const gridColGap = px(5); // 20 px
  const gridColW = Math.floor((rightW - gridPadX * 2 - gridColGap) / 2);
  const worldSlotSize = px(16); // 64 px

  const worldStats: GridStatCell[] = [
    {
      icon: ICONS_16.clock,
      label: 'Oyun süresi',
      value: formatPlaytime(profile.playtime_seconds),
      rankPlace: profile.places?.playtime,
    },
    {
      icon: ICONS_16.creeper,
      label: 'Mob öldürme',
      value: formatInt(profile.mobs_killed),
      rankPlace: profile.places?.mobs_killed,
    },
    {
      icon: ICONS_16.pickaxe,
      label: 'Kırılan blok',
      value: formatInt(profile.blocks_broken),
      rankPlace: profile.places?.blocks_broken,
    },
    {
      icon: ICONS_16.grass,
      label: 'Koyulan blok',
      value: formatInt(profile.blocks_placed),
      rankPlace: profile.places?.blocks_placed,
    },
  ];

  worldStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + gridPadX + col * (gridColW + gridColGap);
    const sy = worldY + gridPadY + row * (gridRowH + gridRowGap);
    drawGridStatCell(ctx, stat, sx, sy, gridColW, gridRowH, worldSlotSize);
  });

  // ==========================================================================
  // 5. Panel 3 (Ekonomi & Piyasa): always rendered with tesmp.me data
  // ==========================================================================
  drawBevelPanel(ctx, rightX, ecoY, rightW, ecoH);

  ecoCells.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + gridPadX + col * (gridColW + gridColGap);
    const sy = ecoY + gridPadY + row * (gridRowH + gridRowGap);
    drawGridStatCell(ctx, stat, sx, sy, gridColW, gridRowH, worldSlotSize);
  });

  // ==========================================================================
  // 6. Bottom Row: İlk giriş (+ Son görülme ONLY when offline; NO UUID!)
  // ==========================================================================
  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  const firstSeenStr = `İlk giriş: ${formatDateTr(profile.first_seen_at)}`;

  if (profile.online) {
    drawMcText(ctx, firstSeenStr, gap, footerY, MC.textSecondary, 'left', 2);
  } else {
    const lastSeenStr = `Son görülme: ${formatRelativeTr(profile.last_seen_at)}`;
    drawMcText(
      ctx,
      `${firstSeenStr}   ·   ${lastSeenStr}`,
      gap,
      footerY,
      MC.textSecondary,
      'left',
      2
    );
  }

  return canvas.toBuffer('image/png');
}

export async function renderSkinCard(
  playerName: string,
  view: 'body' | 'head',
  rank: string | null = null
): Promise<Buffer> {
  const WIDTH = 720;
  const HEIGHT = 680;
  const gap = px(6); // 24 px

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  const imageUrl =
    view === 'head'
      ? getPlayerHeadUrl(playerName, 256)
      : getPlayerBodyUrl(playerName, 256);
  const skinImage = await loadRemoteImage(imageUrl);

  drawBackground(ctx, WIDTH, HEIGHT);

  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, WIDTH - gap, gap + 10, MC.gold, 'right', 2);

  setMcFont(ctx, FONT_SIZE.hero, 700);
  drawMcText(
    ctx,
    truncateText(ctx, playerName, WIDTH - gap * 2 - brandW - 20),
    gap,
    gap,
    MC.text,
    'left',
    4
  );

  let panelY = gap + FONT_SIZE.hero + gap;
  if (rank) {
    drawMcBadge(ctx, gap, gap + FONT_SIZE.hero + 12, rank, {
      fill: MC.goldBg,
      border: MC.gold,
      textColor: MC.gold,
      height: 36,
    });
    panelY = gap + FONT_SIZE.hero + 12 + 36 + gap;
  }

  const panelH = HEIGHT - panelY - gap;
  drawBevelPanel(ctx, gap, panelY, WIDTH - gap * 2, panelH);

  const cx = Math.floor(WIDTH / 2);
  const podiumTopCy = panelY + Math.floor(panelH * 0.74);
  drawTwoStepPixelPodium(ctx, cx, podiumTopCy, 1.05);

  if (skinImage) {
    ctx.imageSmoothingEnabled = false;
    if (view === 'body') {
      const targetH = 352;
      const drawW = Math.round(targetH * (skinImage.width / skinImage.height));
      const sx = Math.round(cx - drawW / 2);
      const sy = Math.round(podiumTopCy + 14 - targetH);
      ctx.drawImage(skinImage, sx, sy, drawW, targetH);
    } else {
      const size = 224;
      const sx = Math.round(cx - size / 2);
      const sy = Math.round(podiumTopCy - 248);
      ctx.drawImage(skinImage, sx, sy, size, size);
    }
  }

  return canvas.toBuffer('image/png');
}

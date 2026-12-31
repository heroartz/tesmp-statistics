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
  type TesmpPlayerProfile,
} from './tesmp.js';

export async function renderPlayerCard(
  profile: TesmpPlayerProfile
): Promise<Buffer> {
  const hasMoney = profile.money_minor != null;
  const hasShards = profile.shards != null;
  const hasBalanceRow = hasMoney || hasShards;

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px equal outer margin & panel gap everywhere!

  const leftW = px(76); // 304 px
  const rightX = gap + leftW + gap; // 352 px
  const rightW = WIDTH - rightX - gap; // 704 px

  // Header block on right top: Name (44px) + 12px + Rank badge (36px) = 92px
  const headerY = gap;
  const badgeY = headerY + FONT_SIZE.hero + 12; // +56 px
  const headerBottom = badgeY + 36; // +92 px

  // Panel 1 (PvP): 3 equal columns (Öldürme, Ölüm, KDR) with BIGGEST numbers (44px)
  const pvpY = headerBottom + gap;
  const pvpH = px(40); // 160 px

  // Panel 2 (Dünya): 2x2 grid (Oyun süresi, Mob öldürme, Kırılan blok, Koyulan blok)
  const worldY = pvpY + pvpH + gap;
  const worldRows = hasBalanceRow ? 3 : 2;
  const worldRowH = px(22); // 88 px
  const worldRowGap = px(5); // 20 px
  const worldPadY = px(6); // 24 px
  const worldH =
    worldPadY * 2 + worldRows * worldRowH + (worldRows - 1) * worldRowGap;

  const panelsBottom = worldY + worldH;
  const footerY = panelsBottom + gap;
  const HEIGHT = footerY + FONT_SIZE.label + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawBackground(ctx, WIDTH, HEIGHT);

  // ==========================================================================
  // 1. Left Skin Panel (Character + 2-step sharp pixel podium vertically centered + status below)
  // ==========================================================================
  const skinPanelH = panelsBottom - gap;
  drawBevelPanel(ctx, gap, gap, leftW, skinPanelH);

  const stageCx = gap + Math.floor(leftW / 2);
  const statusBadgeH = 36;
  const statusBadgeY = gap + skinPanelH - px(6) - statusBadgeH;

  // Center character + 2-step pixel podium vertically in the space above the status badge
  const availableTop = gap + px(5);
  const availableBottom = statusBadgeY - px(4);
  const availableH = availableBottom - availableTop;

  const podiumScale = 0.92;
  const podiumBottomOffset = Math.round(116 * podiumScale); // bottom tip of lower slab below topCy
  const skinH = Math.min(344, availableH - podiumBottomOffset - 8);
  const totalAssemblyH = skinH - 14 + podiumBottomOffset;
  const assemblyTopY = availableTop + Math.floor((availableH - totalAssemblyH) / 2);
  const podiumTopCy = assemblyTopY + skinH - 14;

  // Sharp 2-step pixel-block podium (NO soft shadow!)
  drawTwoStepPixelPodium(ctx, stageCx, podiumTopCy, podiumScale);

  if (skinImage) {
    const aspect = skinImage.width / skinImage.height;
    const drawW = Math.round(skinH * aspect);
    const skinX = Math.round(stageCx - drawW / 2);
    const skinY = Math.round(podiumTopCy + 14 - skinH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, drawW, skinH);
  }

  // Status badge centered below podium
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
  // 2. Right Top Header: Big Username + tesmp.net (gold) + Rank (gold) & Clan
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

  // Rank badge immediately underneath username (gold ONLY on logo & rank)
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

  // Optional active bounty badge (semantic red) right-aligned on badge row
  let badgeRowRightLimit = rightX + rightW;
  if (profile.bounty_minor != null && profile.bounty_minor > 0) {
    const bountyLabel = `Ödül: ${formatMoney(profile.bounty_minor)}`;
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
    drawMcText(
      ctx,
      truncateText(ctx, `Klan: ${profile.team}`, badgeRowRightLimit - tagX),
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
  const computedKdr =
    profile.deaths === 0 ? profile.kills : profile.kdr;
  const kdrColor = computedKdr >= 1 ? MC.green : MC.red;

  const pvpStats: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    color: string;
  }> = [
    {
      icon: ICONS_16.sword,
      label: 'Öldürme',
      value: formatInt(profile.kills),
      color: MC.text,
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
    },
  ];

  const pvpSlotSize = px(12); // 48 px (4px bevel + 4px pad + 32px icon + 4px pad + 4px bevel)
  pvpStats.forEach((stat, idx) => {
    const cx = rightX + pvpPadX + idx * pvpColW;
    const colMaxW = pvpColW - 12;

    // Recessed inventory slot + 16x16 icon (2x = 32px)
    drawSlotWithIcon(ctx, stat.icon, cx, pvpY + px(6), pvpSlotSize, 2);

    // Label right next to inventory slot
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      stat.label,
      cx + pvpSlotSize + 12,
      pvpY + px(6) + Math.floor(pvpSlotSize / 2) + 1,
      MC.textSecondary,
      'left',
      2
    );

    // Biggest number underneath (44 px bold, auto-steps to 36 px only for extreme 9+ digit values)
    setMcFont(ctx, FONT_SIZE.hero, 700);
    ctx.textBaseline = 'top';
    let valText = stat.value;
    if (ctx.measureText(valText).width > colMaxW) {
      setMcFont(ctx, px(8), 700); // 32 px fallback for huge numbers like 12.345,00
      valText = truncateText(ctx, valText, colMaxW);
    }
    drawMcText(ctx, valText, cx, pvpY + px(6) + pvpSlotSize + 16, stat.color, 'left', 4);
  });

  // ==========================================================================
  // 4. Panel 2 (Dünya): 2x2 grid with recessed inventory slots
  // ==========================================================================
  drawBevelPanel(ctx, rightX, worldY, rightW, worldH);

  const worldPadX = px(6); // 24 px
  const worldColGap = px(5); // 20 px
  const worldColW = Math.floor((rightW - worldPadX * 2 - worldColGap) / 2);
  const worldSlotSize = px(16); // 64 px (4px bevel + 4px pad + 48px 3x icon + 4px pad + 4px bevel)

  const worldStats: Array<{
    icon: Sprite16;
    label: string;
    value: string;
  }> = [
    {
      icon: ICONS_16.clock,
      label: 'Oyun süresi',
      value: formatPlaytime(profile.playtime_seconds),
    },
    {
      icon: ICONS_16.creeper,
      label: 'Mob öldürme',
      value: formatInt(profile.mobs_killed),
    },
    {
      icon: ICONS_16.pickaxe,
      label: 'Kırılan blok',
      value: formatInt(profile.blocks_broken),
    },
    {
      icon: ICONS_16.grass,
      label: 'Koyulan blok',
      value: formatInt(profile.blocks_placed),
    },
  ];

  if (hasMoney) {
    worldStats.push({
      icon: ICONS_16.coin,
      label: 'Para',
      value: formatMoney(profile.money_minor ?? 0),
    });
  }
  if (hasShards) {
    worldStats.push({
      icon: ICONS_16.shard,
      label: 'Shard',
      value: formatInt(profile.shards ?? 0),
    });
  }

  worldStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + worldPadX + col * (worldColW + worldColGap);
    const sy = worldY + worldPadY + row * (worldRowH + worldRowGap);

    // Recessed inventory slot with 3x (48x48) 16x16 pixel icon
    const slotY = sy + Math.floor((worldRowH - worldSlotSize) / 2);
    drawSlotWithIcon(ctx, stat.icon, sx, slotY, worldSlotSize, 3);

    const textX = sx + worldSlotSize + 16;
    const textMaxW = worldColW - worldSlotSize - 16;

    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      truncateText(ctx, stat.label, textMaxW),
      textX,
      slotY + 4,
      MC.textSecondary,
      'left',
      2
    );

    setMcFont(ctx, FONT_SIZE.value, 700);
    let valStr = stat.value;
    if (ctx.measureText(valStr).width > textMaxW) {
      setMcFont(ctx, px(6), 700); // 24 px fallback for extreme 13+ char durations
      valStr = truncateText(ctx, valStr, textMaxW);
    }
    drawMcText(ctx, valStr, textX, slotY + 32, MC.text, 'left', 3);
  });

  // ==========================================================================
  // 5. Bottom Row: İlk giriş (+ Son görülme ONLY when offline; NO UUID!)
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

import {
  CARD_WIDTH,
  FONT_SIZE,
  ICONS_16,
  MC,
  createMcCanvas,
  drawBackground,
  drawBevelPanel,
  drawMcText,
  drawStatItem,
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
  const pad = px(10); // 30 px
  const gap = px(8); // 24 px

  const skinPanelW = px(82); // 246 px
  const rightX = pad + skinPanelW + gap; // 300 px
  const rightW = WIDTH - rightX - pad; // 750 px

  // Header height on flat #1D1D21 canvas
  const headerTop = pad;
  const nameY = headerTop;
  const metaY = nameY + FONT_SIZE.title + px(4); // +60 px
  const statusY = metaY + FONT_SIZE.label + px(3); // +33 px
  const hasMetaLine = Boolean(profile.rank || profile.team);
  const actualStatusY = hasMetaLine ? statusY : metaY;

  const panelsStartY = actualStatusY + FONT_SIZE.label + px(8);

  // Panel 1: 2 prominent hero stats (Oyun süresi, Öldürme)
  const heroPanelH = px(42); // 126 px

  // Panel 2: Secondary stats in 2-col uniform grid (3 rows, or 4 if balances enabled)
  const secondaryRows = hasBalanceRow ? 4 : 3;
  const rowStep = px(32); // 96 px per row
  const panelPadY = px(8); // 24 px top/bottom
  const secondaryPanelH =
    panelPadY * 2 + (secondaryRows - 1) * rowStep + FONT_SIZE.label + FONT_SIZE.value + px(4);

  const panelsBottom = panelsStartY + heroPanelH + gap + secondaryPanelH;
  const HEIGHT = panelsBottom + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawBackground(ctx, WIDTH, HEIGHT);

  // 1. Left Flat Skin Panel (Single bevel panel, skin standing directly on flat ground — NO podium, NO shadow!)
  const skinPanelH = panelsBottom - pad;
  drawBevelPanel(ctx, pad, pad, skinPanelW, skinPanelH);

  if (skinImage) {
    const innerPadY = px(10);
    const maxSkinH = skinPanelH - innerPadY * 2;
    const maxSkinW = skinPanelW - px(12);
    const aspect = skinImage.width / skinImage.height;

    let drawH = Math.min(maxSkinH, px(152)); // up to 456 px
    let drawW = Math.round(drawH * aspect);
    if (drawW > maxSkinW) {
      drawW = maxSkinW;
      drawH = Math.round(drawW / aspect);
    }

    const skinX = pad + Math.floor((skinPanelW - drawW) / 2);
    // Feet rest cleanly on the flat ground near bottom of panel
    const skinY = pad + skinPanelH - innerPadY - drawH;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, drawW, drawH);
  }

  // 2. Right Header directly on #1D1D21 (NO box, NO divider line)
  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, rightX + rightW, nameY + px(4), MC.gold, 'right');

  setMcFont(ctx, FONT_SIZE.title, 700);
  const maxNameW = rightW - brandW - px(6);
  drawMcText(
    ctx,
    truncateText(ctx, profile.name, maxNameW),
    rightX,
    nameY,
    MC.text,
    'left'
  );

  // Optional Rank (Gold #FFAA00) & Team (#AAAAAA) directly on canvas
  if (hasMetaLine) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    let cursorX = rightX;
    if (profile.rank) {
      drawMcText(ctx, profile.rank, cursorX, metaY, MC.gold, 'left');
      cursorX += Math.ceil(ctx.measureText(profile.rank).width);
    }
    if (profile.team) {
      const teamText = profile.rank ? `  ·  ${profile.team}` : profile.team;
      drawMcText(
        ctx,
        truncateText(ctx, teamText, rightX + rightW - cursorX),
        cursorX,
        metaY,
        MC.textSecondary,
        'left'
      );
    }
  }

  // Status line: Online -> ONLY "Çevrimiçi" (#55FF55); Offline -> "Son görülme: X önce" (#AAAAAA)
  setMcFont(ctx, FONT_SIZE.label, 400);
  if (profile.online) {
    drawMcText(ctx, 'Çevrimiçi', rightX, actualStatusY, MC.green, 'left');
  } else {
    const lastSeen = `Son görülme: ${formatRelativeTr(profile.last_seen_at)}`;
    drawMcText(
      ctx,
      truncateText(ctx, lastSeen, rightW),
      rightX,
      actualStatusY,
      MC.textSecondary,
      'left'
    );
  }

  // 3. Primary Hero Panel (2 prominent standout metrics: Oyun süresi & Öldürme)
  drawBevelPanel(ctx, rightX, panelsStartY, rightW, heroPanelH);

  const innerPadX = px(8); // 24 px
  const colGap = px(6); // 18 px
  const colW = Math.floor((rightW - innerPadX * 2 - colGap) / 2);

  drawStatItem(ctx, {
    x: rightX + innerPadX,
    y: panelsStartY + px(8),
    maxWidth: colW,
    icon: ICONS_16.clock,
    label: 'Oyun süresi',
    value: formatPlaytime(profile.playtime_seconds),
    valueColor: MC.text,
    prominent: true,
  });

  drawStatItem(ctx, {
    x: rightX + innerPadX + colW + colGap,
    y: panelsStartY + px(8),
    maxWidth: colW,
    icon: ICONS_16.sword,
    label: 'Öldürme',
    value: formatInt(profile.kills),
    valueColor: MC.gold,
    prominent: true,
  });

  // 4. Secondary Stats Panel (Single panel level, separated by whitespace — NO lines!)
  const secY = panelsStartY + heroPanelH + gap;
  drawBevelPanel(ctx, rightX, secY, rightW, secondaryPanelH);

  const kdrValue =
    profile.deaths === 0
      ? formatDecimal(profile.kills, 2)
      : formatDecimal(profile.kdr, 2);

  const secondaryItems: Array<{
    icon: Sprite16;
    label: string;
    value: string;
    color: string;
  }> = [
    {
      icon: ICONS_16.skull,
      label: 'Ölüm',
      value: formatInt(profile.deaths),
      color: MC.text,
    },
    {
      icon: ICONS_16.star,
      label: 'KDR',
      value: kdrValue,
      color: MC.text,
    },
    {
      icon: ICONS_16.creeper,
      label: 'Mob öldürme',
      value: formatInt(profile.mobs_killed),
      color: MC.text,
    },
    {
      icon: ICONS_16.pickaxe,
      label: 'Kırılan blok',
      value: formatInt(profile.blocks_broken),
      color: MC.text,
    },
    {
      icon: ICONS_16.grass,
      label: 'Koyulan blok',
      value: formatInt(profile.blocks_placed),
      color: MC.text,
    },
    {
      icon: ICONS_16.book,
      label: 'İlk giriş',
      value: formatDateTr(profile.first_seen_at),
      color: MC.text,
    },
  ];

  if (hasMoney) {
    secondaryItems.push({
      icon: ICONS_16.coin,
      label: 'Para',
      value: formatMoney(profile.money_minor ?? 0),
      color: MC.gold,
    });
  }
  if (hasShards) {
    secondaryItems.push({
      icon: ICONS_16.shard,
      label: 'Shard',
      value: formatInt(profile.shards ?? 0),
      color: MC.text,
    });
  }

  secondaryItems.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    drawStatItem(ctx, {
      x: rightX + innerPadX + col * (colW + colGap),
      y: secY + panelPadY + row * rowStep,
      maxWidth: colW,
      icon: item.icon,
      label: item.label,
      value: item.value,
      valueColor: item.color,
    });
  });

  return canvas.toBuffer('image/png');
}

export async function renderSkinCard(
  playerName: string,
  view: 'body' | 'head',
  rank: string | null = null
): Promise<Buffer> {
  const WIDTH = px(240); // 720 px
  const HEIGHT = px(216); // 648 px
  const pad = px(10); // 30 px

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  const imageUrl =
    view === 'head'
      ? getPlayerHeadUrl(playerName, 256)
      : getPlayerBodyUrl(playerName, 256);
  const skinImage = await loadRemoteImage(imageUrl);

  drawBackground(ctx, WIDTH, HEIGHT);

  // Header directly on #1D1D21
  const brand = 'tesmp.net';
  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  const brandW = Math.ceil(ctx.measureText(brand).width);
  drawMcText(ctx, brand, WIDTH - pad, pad + px(4), MC.gold, 'right');

  setMcFont(ctx, FONT_SIZE.title, 700);
  drawMcText(
    ctx,
    truncateText(ctx, playerName, WIDTH - pad * 2 - brandW - px(6)),
    pad,
    pad,
    MC.text,
    'left'
  );

  let panelY = pad + FONT_SIZE.title + px(6);
  if (rank) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(ctx, rank, pad, pad + FONT_SIZE.title + px(3), MC.gold, 'left');
    panelY = pad + FONT_SIZE.title + px(3) + FONT_SIZE.label + px(8);
  }

  // Flat beveled panel — player skin directly on flat ground, NO podium, NO shadow!
  const panelH = HEIGHT - panelY - pad;
  drawBevelPanel(ctx, pad, panelY, WIDTH - pad * 2, panelH);

  if (skinImage) {
    ctx.imageSmoothingEnabled = false;
    const innerPad = px(10);
    if (view === 'body') {
      const drawH = panelH - innerPad * 2;
      const drawW = Math.round(drawH * (skinImage.width / skinImage.height));
      const sx = Math.floor((WIDTH - drawW) / 2);
      const sy = panelY + panelH - innerPad - drawH;
      ctx.drawImage(skinImage, sx, sy, drawW, drawH);
    } else {
      const size = px(88); // 264 px
      const sx = Math.floor((WIDTH - size) / 2);
      const sy = panelY + Math.floor((panelH - size) / 2);
      ctx.drawImage(skinImage, sx, sy, size, size);
    }
  }

  return canvas.toBuffer('image/png');
}

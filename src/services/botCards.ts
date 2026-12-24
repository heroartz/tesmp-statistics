import {
  FONTS,
  ICONS,
  ORE,
  createMcCanvas,
  drawOreBadge,
  drawOreBase,
  drawOreFooter,
  drawOreGrooveH,
  drawOreGrooveV,
  drawOreHeader,
  drawOrePanel,
  drawOreXpBar,
  drawPixelSprite,
  drawText,
  formatDateTr,
  formatNumber,
  formatRelativeTr,
  formatTry,
  loadRemoteImage,
  measureSpacedText,
  truncateTextToWidth,
  wrapText,
  type PixelSprite,
} from './mcCanvas.js';
import {
  getPlayerHeadUrl,
  type TesmpMarketItem,
  type TesmpPage,
  type TesmpPostDetail,
  type TesmpPostSummary,
  type TesmpRecentPurchase,
  type TesmpServerStatus,
} from './tesmp.js';

// ============================================================================
// 1. /ping — OreUI Signal & Latency Card (0px sharp corners)
// ============================================================================

export function renderPingCard(
  botLatencyMs: number,
  apiLatencyMs: number
): Buffer {
  const WIDTH = 840;
  const HEIGHT = 340;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const effectivePing = Math.max(
    botLatencyMs,
    apiLatencyMs >= 0 ? apiLatencyMs : 0
  );

  let bars = 5;
  let qualityLabel = 'MÜKEMMEL';
  let statusColor: string = ORE.online;
  let statusShine: string = ORE.onlineShine;
  let statusBg: string = ORE.onlineBg;
  let statusBorder: string = ORE.onlineBorder;

  if (effectivePing > 350) {
    bars = 1;
    qualityLabel = 'ÇOK YÜKSEK';
    statusColor = ORE.danger;
    statusShine = '#F29CA3';
    statusBg = ORE.dangerBg;
    statusBorder = ORE.dangerBorder;
  } else if (effectivePing > 220) {
    bars = 2;
    qualityLabel = 'YÜKSEK';
    statusColor = ORE.danger;
    statusShine = '#F29CA3';
    statusBg = ORE.dangerBg;
    statusBorder = ORE.dangerBorder;
  } else if (effectivePing > 130) {
    bars = 3;
    qualityLabel = 'ORTA';
    statusColor = ORE.warning;
    statusShine = ORE.accentLight;
    statusBg = ORE.warningBg;
    statusBorder = ORE.warningBorder;
  } else if (effectivePing > 75) {
    bars = 4;
    qualityLabel = 'İYİ';
    statusColor = ORE.online;
    statusShine = ORE.onlineShine;
    statusBg = ORE.onlineBg;
    statusBorder = ORE.onlineBorder;
  }

  drawOreBase(ctx, WIDTH, HEIGHT);
  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'Bot Gecikmesi',
    icon: ICONS.beacon,
    badge: {
      text: qualityLabel,
      fill: statusBg,
      border: statusBorder,
      textColor: statusShine,
      dotColor: statusColor,
    },
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const panelH = 166;

  // Single unified OreUI panel with etched vertical grooves
  drawOrePanel(ctx, pad, startY, contentW, panelH, { fill: ORE.surface });

  const signalColW = 164;
  const statColW = Math.floor((contentW - signalColW) / 2);
  const topZoneH = 114;

  drawOreGrooveV(ctx, pad + signalColW, startY + 18, topZoneH - 28);
  drawOreGrooveV(ctx, pad + signalColW + statColW, startY + 18, topZoneH - 28);

  // Classic 0px sharp Minecraft 5-bar signal icon directly on panel
  const barW = 12;
  const barGap = 8;
  const barsTotalW = 5 * barW + 4 * barGap;
  const barsStartX = pad + Math.floor((signalColW - barsTotalW) / 2);
  const barsBaseY = startY + 92;

  for (let i = 0; i < 5; i++) {
    const bh = 16 + i * 13;
    const bx = barsStartX + i * (barW + barGap);
    const by = barsBaseY - bh;
    const active = i < bars;

    ctx.fillStyle = ORE.borderDark;
    ctx.fillRect(bx - 2, by - 2, barW + 4, bh + 4);
    ctx.fillStyle = active ? statusColor : ORE.xpTrack;
    ctx.fillRect(bx, by, barW, bh);
    if (active) {
      ctx.fillStyle = statusShine;
      ctx.fillRect(bx, by, barW, 3);
    }
  }

  // Bot latency cell
  const botX = pad + signalColW;
  drawPixelSprite(ctx, ICONS.clock.grid, ICONS.clock.palette, botX + 22, startY + 20, 3);
  ctx.font = `600 13px "${FONTS.mono}", monospace`;
  ctx.textBaseline = 'top';
  drawText(ctx, 'BOT GECİKMESİ', botX + 54, startY + 24, ORE.textLabel, {
    shadow: 1,
    letterSpacing: 0.8,
  });

  ctx.font = `700 36px "${FONTS.mono}", monospace`;
  drawText(ctx, `${botLatencyMs}`, botX + 22, startY + 54, ORE.textPrimary, {
    shadow: 2,
    letterSpacing: 0.5,
  });
  const botW = measureSpacedText(ctx, `${botLatencyMs}`, 0.5);
  ctx.font = `600 16px "${FONTS.mono}", monospace`;
  drawText(ctx, 'ms', botX + 22 + botW + 8, startY + 70, ORE.textLabel, {
    shadow: 1,
  });

  // Discord WS cell
  const apiX = botX + statColW;
  drawPixelSprite(ctx, ICONS.star.grid, ICONS.star.palette, apiX + 22, startY + 20, 3);
  ctx.font = `600 13px "${FONTS.mono}", monospace`;
  drawText(ctx, 'DISCORD API (WS)', apiX + 54, startY + 24, ORE.textLabel, {
    shadow: 1,
    letterSpacing: 0.8,
  });

  const apiVal = apiLatencyMs >= 0 ? `${apiLatencyMs}` : '—';
  ctx.font = `700 36px "${FONTS.mono}", monospace`;
  drawText(ctx, apiVal, apiX + 22, startY + 54, ORE.textPrimary, {
    shadow: 2,
    letterSpacing: 0.5,
  });
  if (apiLatencyMs >= 0) {
    const apiW = measureSpacedText(ctx, apiVal, 0.5);
    ctx.font = `600 16px "${FONTS.mono}", monospace`;
    drawText(ctx, 'ms', apiX + 22 + apiW + 8, startY + 70, ORE.textLabel, {
      shadow: 1,
    });
  }

  // Bottom XP-style signal quality bar inside panel
  const xpY = startY + topZoneH;
  drawOreGrooveH(ctx, pad + 18, xpY, contentW - 36);
  drawOreXpBar(ctx, pad + 20, xpY + 18, contentW - 40, 12, bars / 5, {
    fillColor: statusColor,
    shineColor: statusShine,
    ticks: 5,
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'TESMP STATISTICS  |  DISCORD GATEWAY',
    `SİNYAL ${bars}/5`,
    statusShine
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 2. /sunucu — OreUI Network Status Card (Unified blocks, game icons)
// ============================================================================

function getRealmMeta(key: string): { label: string; icon: PixelSprite } {
  const lower = key.toLowerCase();
  if (lower === 'smp-lobi') return { label: 'Lobi', icon: ICONS.beacon };
  if (lower === 'smp-nether') return { label: 'Nether', icon: ICONS.nether };
  if (lower === 'smp-end') return { label: 'End', icon: ICONS.shard };
  const ow = /^smp-overworld-(\d+)$/.exec(lower);
  if (ow) return { label: `Overworld ${ow[1]}`, icon: ICONS.block };
  return {
    label: key
      .replace(/^smp-/, '')
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' '),
    icon: ICONS.emerald,
  };
}

export function renderServerStatusCard(
  status: TesmpServerStatus,
  discordStats: { members: number; online: number } | null
): Buffer {
  const entries = Object.entries(status.servers).sort(([a], [b]) =>
    a.localeCompare(b, 'tr-TR', { numeric: true })
  );

  const cols = 3;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const WIDTH = 1040;
  const topPanelH = 100;
  const realmCellH = 96;
  const realmPanelH = rows * realmCellH;
  const HEIGHT = 106 + topPanelH + 54 + realmPanelH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'Sunucu Durumu',
    icon: ICONS.emerald,
    badge: {
      text: status.live ? 'AKTİF' : 'ÇEVRİMDIŞI',
      fill: status.live ? ORE.onlineBg : ORE.dangerBg,
      border: status.live ? ORE.onlineBorder : ORE.dangerBorder,
      textColor: status.live ? ORE.onlineShine : '#F29CA3',
      dotColor: status.live ? ORE.online : ORE.danger,
    },
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;

  // 1. Unified Summary Panel (3 metrics separated by etched grooves)
  drawOrePanel(ctx, pad, startY, contentW, topPanelH, { fill: ORE.surface });

  const topColW = Math.floor(contentW / 3);
  const summary = [
    {
      label: 'AKTİF OYUNCU',
      value: formatNumber(status.online),
      icon: ICONS.creeper,
      accent: true,
    },
    {
      label: 'SUNUCU ADRESİ',
      value: status.address,
      icon: ICONS.beacon,
      accent: false,
    },
    {
      label: 'JAVA SÜRÜMÜ',
      value: status.java_version || 'Güncel',
      icon: ICONS.pickaxe,
      accent: false,
    },
  ];

  summary.forEach((m, idx) => {
    const cx = pad + idx * topColW;
    if (idx > 0) drawOreGrooveV(ctx, cx, startY + 18, topPanelH - 36);

    drawPixelSprite(ctx, m.icon.grid, m.icon.palette, cx + 22, startY + 20, 3);
    ctx.font = `600 13px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(ctx, m.label, cx + 54, startY + 24, ORE.textLabel, {
      shadow: 1,
      letterSpacing: 0.8,
    });

    const fSize = m.value.length > 11 ? 22 : 30;
    ctx.font = `700 ${fSize}px "${FONTS.mono}", monospace`;
    drawText(
      ctx,
      m.value,
      cx + 22,
      startY + 52,
      m.accent ? ORE.accent : ORE.textPrimary,
      { shadow: 2, letterSpacing: 0.4 }
    );
  });

  // 2. Section Label
  const secY = startY + topPanelH + 24;
  ctx.font = `600 13px "${FONTS.mono}", monospace`;
  ctx.textBaseline = 'top';
  drawText(ctx, 'ALT SUNUCU DAĞILIMI', pad, secY, ORE.textLabel, {
    shadow: 1,
    letterSpacing: 1.0,
  });

  // 3. Unified Realm Distribution OreUI Panel
  const gridY = secY + 24;
  drawOrePanel(ctx, pad, gridY, contentW, realmPanelH, { fill: ORE.surface });

  const cellW = Math.floor(contentW / cols);
  const maxPlayers = Math.max(1, ...entries.map(([, c]) => c));

  for (let c = 1; c < cols; c++) {
    drawOreGrooveV(ctx, pad + c * cellW, gridY + 14, realmPanelH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawOreGrooveH(ctx, pad + 18, gridY + r * realmCellH, contentW - 36);
  }

  entries.forEach(([key, count], idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const rx = pad + col * cellW;
    const rw = col === cols - 1 ? pad + contentW - rx : cellW;
    const ry = gridY + row * realmCellH;
    const meta = getRealmMeta(key);
    const share = status.online > 0 ? Math.round((count / status.online) * 100) : 0;

    // Authentic pixel-art biome/realm block directly on surface (NO extra box)
    drawPixelSprite(ctx, meta.icon.grid, meta.icon.palette, rx + 22, ry + 18, 4);

    ctx.font = `700 16px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(ctx, meta.label, rx + 64, ry + 16, ORE.textPrimary, {
      shadow: 1,
      letterSpacing: 0.3,
    });

    ctx.font = `700 16px "${FONTS.mono}", monospace`;
    drawText(ctx, formatNumber(count), rx + rw - 22, ry + 16, ORE.accent, {
      shadow: 1,
      align: 'right',
    });

    ctx.font = `500 12px "${FONTS.mono}", monospace`;
    drawText(ctx, `%${share} pay`, rx + 64, ry + 39, ORE.textLabel, {
      shadow: 1,
    });

    // Clean thin Minecraft XP-style distribution bar (single server gold accent)
    drawOreXpBar(ctx, rx + 22, ry + 66, rw - 44, 10, count / maxPlayers, {
      fillColor: ORE.accent,
      shineColor: ORE.accentLight,
      ticks: 5,
    });
  });

  const leftFooter = discordStats
    ? `DISCORD: ${formatNumber(discordStats.members)} ÜYE  |  ${formatNumber(discordStats.online)} ÇEVRİMİÇİ`
    : 'CANLI SUNUCU VERİSİ';

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    leftFooter,
    `${entries.length} ALT SUNUCU  |  play.tesmp.net`,
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /satinalimlar — OreUI Store Ledger Table (Unified panel, sharp 0px heads)
// ============================================================================

function getPurchaseMeta(kind: string): { icon: PixelSprite; accent: boolean } {
  switch (kind) {
    case 'rank':
      return { icon: ICONS.crown, accent: true };
    case 'key':
      return { icon: ICONS.key, accent: false };
    case 'shard':
      return { icon: ICONS.shard, accent: false };
    default:
      return { icon: ICONS.emerald, accent: false };
  }
}

export async function renderPurchasesCard(
  purchases: TesmpRecentPurchase[],
  filterTitle?: string
): Promise<Buffer> {
  const items = purchases.slice(0, 10);
  const WIDTH = 1040;
  const headerRowH = 40;
  const rowH = 52;
  const tableH = headerRowH + items.length * rowH;
  const HEIGHT = 106 + tableH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const heads = await Promise.all(
    items.map((item) => loadRemoteImage(getPlayerHeadUrl(item.player, 64), 5_000))
  );

  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'Son Satın Alımlar',
    icon: ICONS.crown,
    badge: filterTitle
      ? {
          text: filterTitle.toLocaleUpperCase('tr-TR'),
          fill: ORE.accentBg,
          border: ORE.accentBorder,
          textColor: ORE.accent,
        }
      : undefined,
    brandText: 'MARKET.TRDUELS.COM',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;

  drawOrePanel(ctx, pad, startY, contentW, tableH, { fill: ORE.surface });

  // Recessed table header bar
  ctx.fillStyle = ORE.surfaceRecessed;
  ctx.fillRect(pad + 4, startY + 4, contentW - 8, headerRowH - 4);
  drawOreGrooveH(ctx, pad + 4, startY + headerRowH, contentW - 8);

  const colIdxX = pad + 22;
  const colPlayerX = pad + 68;
  const colProductX = pad + 408;
  const colTimeX = pad + contentW - 22;

  ctx.font = `600 12px "${FONTS.mono}", monospace`;
  ctx.textBaseline = 'middle';
  drawText(ctx, '#', colIdxX, startY + headerRowH / 2 + 1, ORE.textDim, {
    shadow: 1,
    letterSpacing: 0.8,
  });
  drawText(ctx, 'OYUNCU', colPlayerX, startY + headerRowH / 2 + 1, ORE.textDim, {
    shadow: 1,
    letterSpacing: 0.8,
  });
  drawText(ctx, 'ÜRÜN', colProductX, startY + headerRowH / 2 + 1, ORE.textDim, {
    shadow: 1,
    letterSpacing: 0.8,
  });
  drawText(ctx, 'ZAMAN', colTimeX, startY + headerRowH / 2 + 1, ORE.textDim, {
    shadow: 1,
    letterSpacing: 0.8,
    align: 'right',
  });

  items.forEach((purchase, idx) => {
    const ry = startY + headerRowH + idx * rowH;
    if (idx > 0) {
      drawOreGrooveH(ctx, pad + 18, ry, contentW - 36);
    }

    const midY = ry + Math.floor(rowH / 2);
    const meta = getPurchaseMeta(purchase.kind);

    ctx.font = `700 14px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'middle';
    drawText(
      ctx,
      String(idx + 1).padStart(2, '0'),
      colIdxX,
      midY + 1,
      idx < 3 ? ORE.accent : ORE.textDim,
      { shadow: 1 }
    );

    // Sharp 0px pixelated Minecraft head directly on row surface (NO extra box)
    const head = heads[idx];
    const avatarSize = 30;
    const avatarY = Math.round(midY - avatarSize / 2);
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, colPlayerX, avatarY, avatarSize, avatarSize);
    }

    ctx.font = `700 16px "${FONTS.mono}", monospace`;
    drawText(
      ctx,
      truncateTextToWidth(ctx, purchase.player, 270, 0.3),
      colPlayerX + avatarSize + 14,
      midY + 1,
      ORE.textPrimary,
      { shadow: 1, letterSpacing: 0.3 }
    );

    // Authentic game pixel icon directly on row (crown / key / shard)
    drawPixelSprite(
      ctx,
      meta.icon.grid,
      meta.icon.palette,
      colProductX,
      Math.round(midY - 12),
      3
    );

    ctx.font = `600 15px "${FONTS.sans}", sans-serif`;
    drawText(
      ctx,
      truncateTextToWidth(ctx, purchase.product, 350),
      colProductX + 34,
      midY + 1,
      meta.accent ? ORE.accent : ORE.textSecondary,
      { shadow: 1 }
    );

    ctx.font = `500 13px "${FONTS.mono}", monospace`;
    drawText(ctx, formatRelativeTr(purchase.at), colTimeX, midY + 1, ORE.textLabel, {
      shadow: 1,
      align: 'right',
    });
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `SON ${items.length} MAĞAZA İŞLEMİ`,
    'market.trduels.com/pages/tesmp',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /market — OreUI Catalog Grid (Unified panel, sharp 0px thumbnails)
// ============================================================================

export async function renderMarketCard(items: TesmpMarketItem[]): Promise<Buffer> {
  const WIDTH = 1040;
  const cols = items.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const cellH = 176;
  const gridH = rows * cellH;
  const HEIGHT = 106 + gridH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const images = await Promise.all(
    items.map((item) => loadRemoteImage(item.image, 6_000))
  );

  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'TeSMP Mağaza',
    icon: ICONS.emerald,
    brandText: 'MARKET.TRDUELS.COM',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const cellW = Math.floor(contentW / cols);

  drawOrePanel(ctx, pad, startY, contentW, gridH, { fill: ORE.surface });

  for (let c = 1; c < cols; c++) {
    drawOreGrooveV(ctx, pad + c * cellW, startY + 14, gridH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawOreGrooveH(ctx, pad + 18, startY + r * cellH, contentW - 36);
  }

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = pad + col * cellW;
    const cw = col === cols - 1 ? pad + contentW - cx : cellW;
    const cy = startY + row * cellH;

    // 0px sharp product artwork with thin 2px dark outline
    const imgSize = 80;
    const imgX = cx + 22;
    const imgY = cy + 22;
    const img = images[idx];

    ctx.fillStyle = ORE.borderDark;
    ctx.fillRect(imgX - 2, imgY - 2, imgSize + 4, imgSize + 4);
    ctx.fillStyle = ORE.surfaceRecessed;
    ctx.fillRect(imgX, imgY, imgSize, imgSize);
    if (img) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);
      ctx.imageSmoothingEnabled = false;
    } else {
      drawPixelSprite(ctx, ICONS.crown.grid, ICONS.crown.palette, imgX + 16, imgY + 16, 6);
    }

    const infoX = imgX + imgSize + 16;
    const infoMaxW = cx + cw - infoX - 20;

    ctx.font = `600 12px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(
      ctx,
      truncateTextToWidth(ctx, item.section.toLocaleUpperCase('tr-TR'), infoMaxW, 0.6),
      infoX,
      imgY + 2,
      ORE.textLabel,
      { shadow: 1, letterSpacing: 0.6 }
    );

    ctx.font = `700 17px "${FONTS.sans}", sans-serif`;
    const nameLines = wrapText(ctx, item.name, infoMaxW, 2);
    nameLines.forEach((line, li) => {
      drawText(ctx, line, infoX, imgY + 24 + li * 22, ORE.textPrimary, { shadow: 1 });
    });

    // Price row at bottom of cell (sharp tabular mono number + clean ₺)
    const priceY = cy + cellH - 36;
    const numStr = item.price.toLocaleString('tr-TR');
    ctx.font = `700 24px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'middle';
    drawText(ctx, numStr, cx + 22, priceY, ORE.accent, { shadow: 2 });
    const numW = ctx.measureText(numStr).width;
    ctx.font = `700 19px "${FONTS.sans}", sans-serif`;
    drawText(ctx, ` ₺${item.from ? '+' : ''}`, cx + 22 + numW, priceY, ORE.accent, {
      shadow: 2,
    });

    if (item.oldPrice != null && item.oldPrice > item.price) {
      const oldText = formatTry(item.oldPrice);
      ctx.font = `500 13px "${FONTS.mono}", monospace`;
      const oldW = ctx.measureText(oldText).width;
      const rightX = cx + cw - 22;
      drawText(ctx, oldText, rightX, priceY, ORE.textDim, {
        shadow: 1,
        align: 'right',
      });
      ctx.fillStyle = ORE.danger;
      ctx.fillRect(rightX - oldW, priceY, oldW, 2);
    } else if (item.from) {
      ctx.font = `600 11px "${FONTS.mono}", monospace`;
      drawText(ctx, 'BAŞLANGIÇ', cx + cw - 22, priceY, ORE.textDim, {
        shadow: 1,
        letterSpacing: 0.6,
        align: 'right',
      });
    }
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'RÜTBELER  |  SHARD PAKETLERİ  |  KASA ANAHTARLARI',
    'market.trduels.com/pages/tesmp',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 5. /guncellemeler — OreUI Changelog & Blog Board
// ============================================================================

export function renderPostsCard(
  posts: TesmpPostSummary[],
  category: 'guncelleme' | 'blog'
): Buffer {
  const isUpdates = category === 'guncelleme';
  const WIDTH = 1040;
  const pad = 32;
  const contentW = WIDTH - pad * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const prepared = posts.map((post) => {
    probe.font = `400 14px "${FONTS.sans}", sans-serif`;
    const summaryLines = wrapText(probe, post.summary, contentW - 52, 3);
    const height = 58 + summaryLines.length * 22 + 20;
    return { post, summaryLines, height };
  });

  const listH = prepared.reduce((acc, item) => acc + item.height, 0);
  const HEIGHT = 106 + listH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: isUpdates ? 'Son Güncellemeler' : 'Blog & Rehberler',
    icon: ICONS.book,
  });

  drawOrePanel(ctx, pad, startY, contentW, listH, { fill: ORE.surface });

  let cursorY = startY;
  prepared.forEach(({ post, summaryLines, height }, idx) => {
    if (idx > 0) {
      drawOreGrooveH(ctx, pad + 20, cursorY, contentW - 40);
    }

    const dateStr = formatDateTr(post.published_at);
    ctx.font = `500 13px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(ctx, dateStr, pad + contentW - 24, cursorY + 24, ORE.textLabel, {
      shadow: 1,
      align: 'right',
    });

    const dateW = Math.ceil(ctx.measureText(dateStr).width);
    let titleMaxW = contentW - 48 - dateW - 18;

    if (post.version_label) {
      const verStr = `v${post.version_label}`;
      ctx.font = `600 12px "${FONTS.mono}", monospace`;
      const verW = Math.ceil(measureSpacedText(ctx, verStr, 0.8)) + 20;
      const verX = pad + contentW - 24 - dateW - 12 - verW;
      drawOreBadge(ctx, verX, cursorY + 18, verStr, {
        fill: ORE.accentBg,
        border: ORE.accentBorder,
        textColor: ORE.accent,
        height: 24,
      });
      titleMaxW = verX - (pad + 24) - 16;
    }

    ctx.font = `700 18px "${FONTS.sans}", sans-serif`;
    ctx.textBaseline = 'top';
    drawText(
      ctx,
      truncateTextToWidth(ctx, post.title, titleMaxW),
      pad + 24,
      cursorY + 20,
      ORE.textPrimary,
      { shadow: 1 }
    );

    ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
    summaryLines.forEach((line, li) => {
      drawText(ctx, line, pad + 24, cursorY + 50 + li * 22, ORE.textSecondary, {
        shadow: 1,
      });
    });

    cursorY += height;
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    isUpdates ? 'TESMP GÜNCELLEME NOTLARI' : 'TESMP BLOG & REHBER ARŞİVİ',
    isUpdates ? 'tesmp.net/guncellemeler' : 'tesmp.net/blog',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /kurallar — OreUI Rules Tablet (Unified 2-col panel, crisp etched grooves)
// ============================================================================

interface ParsedRule {
  number: string;
  title: string;
  body: string;
}

function parseRules(content: string): { intro: string; rules: ParsedRule[] } {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let intro = '';
  const rules: ParsedRule[] = [];
  let current: ParsedRule | null = null;

  for (const line of lines) {
    const match = /^(\d+)\.\s+(.+)$/.exec(line);
    if (match) {
      current = { number: match[1], title: match[2].trim(), body: '' };
      rules.push(current);
    } else if (current) {
      current.body = current.body ? `${current.body} ${line}` : line;
    } else {
      intro = intro ? `${intro} ${line}` : line;
    }
  }

  return { intro, rules };
}

export function renderRulesCard(page: TesmpPage): Buffer {
  const { intro, rules } = parseRules(page.content);
  const WIDTH = 1040;
  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const cols = 2;
  const colW = Math.floor(contentW / cols);

  const probe = createMcCanvas(WIDTH, 200).ctx;
  probe.font = `400 14px "${FONTS.sans}", sans-serif`;

  const prepared = rules.map((rule) => ({
    rule,
    lines: wrapText(probe, rule.body, colW - 52, 4),
  }));

  const rows = Math.max(1, Math.ceil(prepared.length / cols));
  const rowHeights: number[] = [];
  for (let r = 0; r < rows; r++) {
    const left = prepared[r * 2];
    const right = prepared[r * 2 + 1];
    const maxLines = Math.max(left?.lines.length ?? 1, right?.lines.length ?? 1);
    rowHeights.push(Math.max(90, 52 + maxLines * 21 + 18));
  }

  const gridH = rowHeights.reduce((a, b) => a + b, 0);
  const HEIGHT = 130 + gridH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: page.title || 'Oyun Kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
    icon: ICONS.shield,
  });

  drawOrePanel(ctx, pad, startY, contentW, gridH, { fill: ORE.surface });
  drawOreGrooveV(ctx, pad + colW, startY + 14, gridH - 28);

  let cursorY = startY;
  for (let r = 0; r < rows; r++) {
    const rh = rowHeights[r];
    if (r > 0) drawOreGrooveH(ctx, pad + 18, cursorY, contentW - 36);

    for (let c = 0; c < cols; c++) {
      const item = prepared[r * cols + c];
      if (!item) continue;

      const rx = pad + c * colW;

      ctx.font = `700 15px "${FONTS.mono}", monospace`;
      ctx.textBaseline = 'top';
      drawText(ctx, `${item.rule.number}.`, rx + 24, cursorY + 20, ORE.accent, {
        shadow: 1,
      });

      ctx.font = `700 15px "${FONTS.mono}", monospace`;
      drawText(
        ctx,
        truncateTextToWidth(ctx, item.rule.title, colW - 76, 0.5),
        rx + 54,
        cursorY + 20,
        ORE.textPrimary,
        { shadow: 1, letterSpacing: 0.5 }
      );

      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      item.lines.forEach((line, li) => {
        drawText(ctx, line, rx + 24, cursorY + 48 + li * 21, ORE.textSecondary, {
          shadow: 1,
        });
      });
    }
    cursorY += rh;
  }

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'İTİRAZ VE BİLDİRİMLER İÇİN DISCORD SUNUCUMUZDAN ULAŞABİLİRSİN',
    'tesmp.net/s/oyun-kurallari',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /modlar — OreUI Banned vs Allowed Mods Board
// ============================================================================

interface ModSectionBlock {
  heading: string;
  bullets: string[];
}

function parseModsMarkdown(body: string): {
  banned: ModSectionBlock[];
  allowed: ModSectionBlock[];
} {
  const lines = body.split(/\r?\n/).map((l) => l.trim());
  const banned: ModSectionBlock[] = [];
  const allowed: ModSectionBlock[] = [];

  let mode: 'intro' | 'banned' | 'allowed' = 'intro';
  let current: ModSectionBlock | null = null;

  for (const raw of lines) {
    if (!raw) continue;
    const clean = raw.replace(/\*\*/g, '');

    if (clean.startsWith('## ')) {
      const h2 = clean.slice(3).trim();
      if (h2.toLocaleLowerCase('tr-TR').includes('yasak')) {
        mode = 'banned';
        current = null;
      } else {
        mode = 'allowed';
        current = { heading: h2, bullets: [] };
        allowed.push(current);
      }
      continue;
    }

    if (clean.startsWith('### ')) {
      current = { heading: clean.slice(4).trim(), bullets: [] };
      if (mode === 'banned') banned.push(current);
      else allowed.push(current);
      continue;
    }

    if (mode === 'intro') continue;

    if (!current) {
      current = { heading: mode === 'banned' ? 'Yasaklı' : 'İzin Verilen', bullets: [] };
      if (mode === 'banned') banned.push(current);
      else allowed.push(current);
    }

    current.bullets.push(clean.startsWith('- ') ? clean.slice(2).trim() : clean);
  }

  return { banned, allowed };
}

export function renderModsCard(post: TesmpPostDetail): Buffer {
  const { banned, allowed } = parseModsMarkdown(post.body);
  const WIDTH = 1040;
  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const colW = Math.floor(contentW / 2);

  const probe = createMcCanvas(WIDTH, 200).ctx;

  const measureColumn = (blocks: ModSectionBlock[]): {
    totalH: number;
    measured: Array<{ heading: string; wrappedBullets: string[][] }>;
  } => {
    let h = 62;
    const measured = blocks.map((block) => {
      h += 28;
      probe.font = `400 14px "${FONTS.sans}", sans-serif`;
      const wrappedBullets = block.bullets.map((b) => {
        const lines = wrapText(probe, b, colW - 60, 4);
        h += lines.length * 20 + 8;
        return lines;
      });
      h += 12;
      return { heading: block.heading, wrappedBullets };
    });
    return { totalH: h + 14, measured };
  };

  const leftCol = measureColumn(banned);
  const rightCol = measureColumn(allowed);
  const panelH = Math.max(leftCol.totalH, rightCol.totalH, 390);
  const HEIGHT = 130 + panelH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'Yasaklı ve İzin Verilen Modlar',
    subtitle: 'Haksız avantaj sağlayan tüm hile, radar ve otomasyon modları yasaktır.',
    icon: ICONS.anvil,
  });

  drawOrePanel(ctx, pad, startY, contentW, panelH, { fill: ORE.surface });
  drawOreGrooveV(ctx, pad + colW, startY + 16, panelH - 32);

  const drawColumn = (
    x: number,
    badgeText: string,
    semanticColor: string,
    semanticText: string,
    semanticBg: string,
    semanticBorder: string,
    measured: Array<{ heading: string; wrappedBullets: string[][] }>
  ): void => {
    drawOreBadge(ctx, x + 24, startY + 20, badgeText, {
      fill: semanticBg,
      border: semanticBorder,
      textColor: semanticText,
      dotColor: semanticColor,
      height: 26,
    });

    let cy = startY + 62;
    ctx.textBaseline = 'top';

    for (const block of measured) {
      ctx.font = `700 14px "${FONTS.mono}", monospace`;
      drawText(ctx, block.heading.toLocaleUpperCase('tr-TR'), x + 24, cy, ORE.textPrimary, {
        shadow: 1,
        letterSpacing: 0.5,
      });
      cy += 28;

      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      for (const bulletLines of block.wrappedBullets) {
        // Sharp 4x4 pixel square bullet
        ctx.fillStyle = semanticColor;
        ctx.fillRect(x + 25, cy + 7, 4, 4);

        bulletLines.forEach((line, li) => {
          drawText(ctx, line, x + 38, cy + li * 20, ORE.textSecondary, {
            shadow: 1,
          });
        });
        cy += bulletLines.length * 20 + 8;
      }
      cy += 12;
    }
  };

  drawColumn(
    pad,
    'YASAKLI MODLAR',
    ORE.danger,
    '#F29CA3',
    ORE.dangerBg,
    ORE.dangerBorder,
    leftCol.measured
  );

  drawColumn(
    pad + colW,
    'İZİN VERİLENLER & XAERO',
    ORE.online,
    ORE.onlineShine,
    ORE.onlineBg,
    ORE.onlineBorder,
    rightCol.measured
  );

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'EMİN OLMADIĞIN MODLARI KULLANMADAN ÖNCE YETKİLİLERE SOR',
    'tesmp.net/blog/yasakli-modlar',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 8. /oyunkomutlari — OreUI In-Game Commands Reference
// ============================================================================

export interface CommandSection {
  title: string;
  lines: string[];
}

export function parseCommandSections(content: string): {
  intro: string;
  sections: CommandSection[];
} {
  const blocks = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const sections: CommandSection[] = [];
  let intro = '';
  let current: CommandSection | null = null;

  for (const line of blocks) {
    const isHeader =
      !line.startsWith('/') &&
      line.length <= 40 &&
      line === line.toLocaleUpperCase('tr-TR') &&
      /[A-ZÇĞİÖŞÜ]/.test(line);

    if (isHeader) {
      current = { title: line, lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      intro = intro ? `${intro} ${line}` : line;
    }
  }

  return { intro, sections };
}

function splitCommandLine(line: string): { cmd: string | null; desc: string } {
  const colonIdx = line.indexOf(':');
  if (line.startsWith('/') && colonIdx > 0) {
    return {
      cmd: line.slice(0, colonIdx).trim(),
      desc: line.slice(colonIdx + 1).trim(),
    };
  }
  return { cmd: null, desc: line };
}

export function renderCommandDetailCard(options: {
  badge: string;
  title: string;
  subtitle?: string;
  entries: Array<{ section?: string; line: string }>;
}): Buffer {
  const WIDTH = 1040;
  const pad = 32;
  const contentW = WIDTH - pad * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const prepared = options.entries.slice(0, 16).map((entry) => {
    const { cmd, desc } = splitCommandLine(entry.line);
    probe.font = `400 14px "${FONTS.sans}", sans-serif`;
    const descMaxW = cmd ? contentW - 350 : contentW - 48;
    const descLines = wrapText(probe, desc, Math.max(260, descMaxW), 2);
    const height = Math.max(48, 22 + descLines.length * 20);
    return { section: entry.section, cmd, descLines, height };
  });

  const listH = prepared.reduce((a, b) => a + b.height, 0);
  const HEIGHT = 130 + listH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: options.title,
    subtitle: options.subtitle,
    icon: ICONS.book,
    badge: {
      text: options.badge,
      fill: ORE.surfaceRaised,
      border: '#353542',
      textColor: ORE.textLabel,
    },
  });

  drawOrePanel(ctx, pad, startY, contentW, listH, { fill: ORE.surface });

  let cursorY = startY;
  prepared.forEach((item, idx) => {
    if (idx > 0) {
      drawOreGrooveH(ctx, pad + 18, cursorY, contentW - 36);
    }

    if (item.cmd) {
      ctx.font = `700 14px "${FONTS.mono}", monospace`;
      ctx.textBaseline = 'middle';
      drawText(
        ctx,
        truncateTextToWidth(ctx, item.cmd, 290, 0.2),
        pad + 22,
        cursorY + item.height / 2 + 1,
        ORE.accent,
        { shadow: 1, letterSpacing: 0.2 }
      );

      const descX = pad + 324;
      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 20;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        drawText(ctx, l, descX, startTextY + li * 20, ORE.textSecondary, {
          shadow: 1,
        });
      });
    } else {
      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 20;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        drawText(ctx, l, pad + 22, startTextY + li * 20, ORE.textLabel, {
          shadow: 1,
        });
      });
    }

    if (item.section) {
      ctx.font = `600 11px "${FONTS.mono}", monospace`;
      ctx.textBaseline = 'middle';
      drawText(
        ctx,
        item.section,
        pad + contentW - 22,
        cursorY + item.height / 2 + 1,
        ORE.textDim,
        { shadow: 1, align: 'right' }
      );
    }

    cursorY += item.height;
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${options.entries.length} KOMUT / NOT LİSTELENDİ`,
    'tesmp.net/s/komutlar',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

export function renderCommandsOverviewCard(sections: CommandSection[]): Buffer {
  const WIDTH = 1040;
  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const cols = 3;
  const cellW = Math.floor(contentW / cols);
  const rows = Math.max(1, Math.ceil(sections.length / cols));
  const cellH = 128;
  const gridH = rows * cellH;
  const HEIGHT = 130 + gridH + 74;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawOreBase(ctx, WIDTH, HEIGHT);

  const startY = drawOreHeader(ctx, WIDTH, {
    title: 'Oyun İçi Komutlar',
    subtitle:
      'Detaylı açıklamalar için /oyunkomutlari kategori:<başlık> veya ara:<kelime> kullan.',
    icon: ICONS.book,
  });

  drawOrePanel(ctx, pad, startY, contentW, gridH, { fill: ORE.surface });

  for (let c = 1; c < cols; c++) {
    drawOreGrooveV(ctx, pad + c * cellW, startY + 14, gridH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawOreGrooveH(ctx, pad + 18, startY + r * cellH, contentW - 36);
  }

  sections.forEach((section, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = pad + col * cellW;
    const cw = col === cols - 1 ? pad + contentW - cx : cellW;
    const cy = startY + row * cellH;

    const cmdOnly = section.lines
      .map((l) => splitCommandLine(l).cmd)
      .filter((c): c is string => Boolean(c));

    ctx.font = `700 13px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(
      ctx,
      truncateTextToWidth(ctx, section.title, cw - 62, 0.5),
      cx + 20,
      cy + 18,
      ORE.accent,
      { shadow: 1, letterSpacing: 0.5 }
    );

    ctx.font = `600 12px "${FONTS.mono}", monospace`;
    drawText(ctx, String(cmdOnly.length), cx + cw - 20, cy + 18, ORE.textDim, {
      shadow: 1,
      align: 'right',
    });

    const cleanCommands = [
      ...new Set(
        cmdOnly.map((c) =>
          c
            .split(',')[0]
            .replace(/<[^>]+>/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        )
      ),
    ];
    const preview = cleanCommands.join(' · ');
    ctx.font = `400 12.5px "${FONTS.mono}", monospace`;
    const previewLines = wrapText(ctx, preview, cw - 40, 3).map((line) =>
      line.replace(/\s*·\s*$/, '').replace(/^\s*·\s*/, '')
    );
    previewLines.forEach((line, li) => {
      drawText(ctx, line, cx + 20, cy + 46 + li * 21, ORE.textSecondary, {
        shadow: 1,
      });
    });
  });

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${sections.length} KATEGORİ  |  DETAY İÇİN KATEGORİ SEÇ`,
    'tesmp.net/s/komutlar',
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

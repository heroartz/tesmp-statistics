import {
  COLORS,
  FONTS,
  GLYPHS,
  createMcCanvas,
  drawBadge,
  drawCardBase,
  drawCleanFooter,
  drawCleanHeader,
  drawDividerH,
  drawDividerV,
  drawMonoGlyph,
  drawProgressBar,
  drawSurface,
  formatDateTr,
  formatNumber,
  formatRelativeTr,
  formatTry,
  loadRemoteImage,
  traceRoundedRect,
  truncateTextToWidth,
  wrapText,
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
// 1. /ping — Clean Latency & Signal Card
// ============================================================================

export function renderPingCard(
  botLatencyMs: number,
  apiLatencyMs: number
): Buffer {
  const WIDTH = 820;
  const HEIGHT = 340;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const effectivePing = Math.max(
    botLatencyMs,
    apiLatencyMs >= 0 ? apiLatencyMs : 0
  );

  let bars = 5;
  let qualityLabel = 'Mükemmel';
  let semanticColor: string = COLORS.positive;
  let semanticBg: string = COLORS.positiveBg;
  let semanticBorder: string = COLORS.positiveBorder;

  if (effectivePing > 350) {
    bars = 1;
    qualityLabel = 'Çok Yüksek';
    semanticColor = COLORS.negative;
    semanticBg = COLORS.negativeBg;
    semanticBorder = COLORS.negativeBorder;
  } else if (effectivePing > 220) {
    bars = 2;
    qualityLabel = 'Yüksek';
    semanticColor = COLORS.negative;
    semanticBg = COLORS.negativeBg;
    semanticBorder = COLORS.negativeBorder;
  } else if (effectivePing > 130) {
    bars = 3;
    qualityLabel = 'Orta';
    semanticColor = COLORS.warning;
    semanticBg = COLORS.warningBg;
    semanticBorder = COLORS.warningBorder;
  } else if (effectivePing > 75) {
    bars = 4;
    qualityLabel = 'İyi';
    semanticColor = COLORS.positive;
    semanticBg = COLORS.positiveBg;
    semanticBorder = COLORS.positiveBorder;
  }

  drawCardBase(ctx, WIDTH, HEIGHT);
  const startY = drawCleanHeader(ctx, WIDTH, {
    badge: {
      text: `Bağlantı · ${qualityLabel}`,
      fill: semanticBg,
      border: semanticBorder,
      textColor: semanticColor,
      dotColor: semanticColor,
    },
    title: 'Bot Gecikmesi',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const panelH = 148;

  // Single unified container with 1px internal vertical dividers
  drawSurface(ctx, pad, startY, contentW, panelH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const signalColW = 160;
  const statColW = Math.floor((contentW - signalColW) / 2);

  drawDividerV(ctx, pad + signalColW, startY + 18, panelH - 58);
  drawDividerV(ctx, pad + signalColW + statColW, startY + 18, panelH - 58);

  // Minimal 5-bar signal indicator directly on surface (NO extra box)
  const barW = 10;
  const barGap = 7;
  const barsTotalW = 5 * barW + 4 * barGap;
  const barsStartX = pad + Math.floor((signalColW - barsTotalW) / 2);
  const barsBaseY = startY + 86;

  for (let i = 0; i < 5; i++) {
    const bh = 14 + i * 11;
    const bx = barsStartX + i * (barW + barGap);
    const by = barsBaseY - bh;
    traceRoundedRect(ctx, bx, by, barW, bh, 2);
    ctx.fillStyle = i < bars ? semanticColor : COLORS.track;
    ctx.fill();
  }

  // Bot latency cell
  const botX = pad + signalColW;
  ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Bot Gecikmesi', botX + 24, startY + 24);

  ctx.font = `700 34px "${FONTS.mono}", monospace`;
  ctx.fillStyle = COLORS.textPrimary;
  ctx.fillText(`${botLatencyMs}`, botX + 24, startY + 48);
  const botNumW = ctx.measureText(`${botLatencyMs}`).width;
  ctx.font = `500 16px "${FONTS.mono}", monospace`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('ms', botX + 24 + botNumW + 6, startY + 63);

  // Discord WS cell
  const apiX = botX + statColW;
  ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('Discord API (WS)', apiX + 24, startY + 24);

  const apiVal = apiLatencyMs >= 0 ? `${apiLatencyMs}` : '—';
  ctx.font = `700 34px "${FONTS.mono}", monospace`;
  ctx.fillStyle = COLORS.textPrimary;
  ctx.fillText(apiVal, apiX + 24, startY + 48);
  if (apiLatencyMs >= 0) {
    const apiNumW = ctx.measureText(apiVal).width;
    ctx.font = `500 16px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText('ms', apiX + 24 + apiNumW + 6, startY + 63);
  }

  // Internal bottom divider + thin 5px quality bar
  const barRowY = startY + panelH - 36;
  drawDividerH(ctx, pad + 20, barRowY, contentW - 40);
  drawProgressBar(ctx, pad + 20, barRowY + 16, contentW - 40, 5, bars / 5, {
    fillColor: semanticColor,
    trackColor: COLORS.track,
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'TeSMP Statistics · Discord Gateway',
    `Sinyal ${bars}/5`,
    semanticColor
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 2. /sunucu — Clean Server Network Status Card
// ============================================================================

function formatRealmLabel(key: string): string {
  const lower = key.toLowerCase();
  if (lower === 'smp-lobi') return 'Lobi';
  if (lower === 'smp-nether') return 'Nether';
  if (lower === 'smp-end') return 'End';
  const ow = /^smp-overworld-(\d+)$/.exec(lower);
  if (ow) return `Overworld ${ow[1]}`;
  return key
    .replace(/^smp-/, '')
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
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
  const topH = 96;
  const realmCellH = 88;
  const realmPanelH = rows * realmCellH;
  const HEIGHT = 132 + topH + 54 + realmPanelH + 72;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    badge: {
      text: status.live ? 'Çevrimiçi' : 'Çevrimdışı',
      fill: status.live ? COLORS.positiveBg : COLORS.negativeBg,
      border: status.live ? COLORS.positiveBorder : COLORS.negativeBorder,
      textColor: status.live ? COLORS.positive : COLORS.negative,
      dotColor: status.live ? COLORS.positive : COLORS.negative,
    },
    title: 'Sunucu Durumu',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;

  // 1. Unified Summary Strip (3 metrics separated by 1px vertical dividers)
  drawSurface(ctx, pad, startY, contentW, topH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const topColW = contentW / 3;
  const summaryMetrics = [
    {
      label: 'Aktif Oyuncu',
      value: formatNumber(status.online),
      highlight: true,
    },
    {
      label: 'Sunucu Adresi',
      value: status.address,
      highlight: false,
    },
    {
      label: 'Java Sürümü',
      value: status.java_version || 'Güncel',
      highlight: false,
    },
  ];

  summaryMetrics.forEach((m, idx) => {
    const cx = Math.round(pad + idx * topColW);
    if (idx > 0) drawDividerV(ctx, cx, startY + 18, topH - 36);

    ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(m.label, cx + 24, startY + 20);

    const fontSize = m.value.length > 11 ? 22 : 30;
    ctx.font = `700 ${fontSize}px "${FONTS.mono}", monospace`;
    ctx.fillStyle = m.highlight ? COLORS.accent : COLORS.textPrimary;
    ctx.fillText(m.value, cx + 24, startY + 44);
  });

  // 2. Section label
  const secY = startY + topH + 24;
  ctx.font = `600 12px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('ALT SUNUCU DAĞILIMI', pad, secY);

  // 3. Unified Realm Distribution Container (3-col grid with internal 1px dividers)
  const gridY = secY + 24;
  drawSurface(ctx, pad, gridY, contentW, realmPanelH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const cellW = Math.floor(contentW / cols);
  const maxPlayers = Math.max(1, ...entries.map(([, c]) => c));

  // Internal grid dividers
  for (let c = 1; c < cols; c++) {
    drawDividerV(ctx, pad + c * cellW, gridY + 14, realmPanelH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawDividerH(ctx, pad + 18, gridY + r * realmCellH, contentW - 36);
  }

  entries.forEach(([key, count], idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const rx = pad + col * cellW;
    const rw = col === cols - 1 ? pad + contentW - rx : cellW;
    const ry = gridY + row * realmCellH;

    const share = status.online > 0 ? Math.round((count / status.online) * 100) : 0;

    ctx.font = `600 14px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(formatRealmLabel(key), rx + 22, ry + 18);

    ctx.font = `600 14px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'right';
    ctx.fillText(`${formatNumber(count)}`, rx + rw - 22, ry + 18);

    ctx.font = `400 12px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText(`%${share} pay`, rx + 22, ry + 40);

    drawProgressBar(ctx, rx + 22, ry + 64, rw - 44, 5, count / maxPlayers, {
      fillColor: COLORS.accent,
      trackColor: COLORS.track,
    });
  });

  const leftFooter = discordStats
    ? `Discord Topluluğu: ${formatNumber(discordStats.members)} üye · ${formatNumber(discordStats.online)} çevrimiçi`
    : 'Canlı Sunucu Verisi';

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    leftFooter,
    `${entries.length} alt sunucu · play.tesmp.net`,
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /satinalimlar — Clean Store Ledger Table Card
// ============================================================================

function getPurchaseKindMeta(kind: string): {
  label: string;
  glyph: readonly string[];
  accent: boolean;
} {
  switch (kind) {
    case 'rank':
      return { label: 'Rütbe', glyph: GLYPHS.crown, accent: true };
    case 'key':
      return { label: 'Anahtar', glyph: GLYPHS.key, accent: false };
    case 'shard':
      return { label: 'Shard', glyph: GLYPHS.shard, accent: false };
    default:
      return { label: 'Ürün', glyph: GLYPHS.star, accent: false };
  }
}

export async function renderPurchasesCard(
  purchases: TesmpRecentPurchase[],
  filterTitle?: string
): Promise<Buffer> {
  const items = purchases.slice(0, 10);
  const WIDTH = 1040;
  const headerRowH = 38;
  const rowH = 52;
  const tableH = headerRowH + items.length * rowH;
  const HEIGHT = 128 + tableH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const heads = await Promise.all(
    items.map((item) => loadRemoteImage(getPlayerHeadUrl(item.player, 64), 5_000))
  );

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: filterTitle ? `Mağaza Kayıtları · ${filterTitle}` : 'Mağaza Kayıtları',
    title: 'Son Satın Alımlar',
    brandText: 'MARKET.TRDUELS.COM',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;

  // Single unified table container
  drawSurface(ctx, pad, startY, contentW, tableH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  // Table column headers
  const colIdxX = pad + 20;
  const colPlayerX = pad + 64;
  const colProductX = pad + 400;
  const colTimeX = pad + contentW - 22;

  ctx.font = `600 11px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textDim;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('#', colIdxX, startY + headerRowH / 2);
  ctx.fillText('OYUNCU', colPlayerX, startY + headerRowH / 2);
  ctx.fillText('ÜRÜN', colProductX, startY + headerRowH / 2);
  ctx.textAlign = 'right';
  ctx.fillText('ZAMAN', colTimeX, startY + headerRowH / 2);

  drawDividerH(ctx, pad, startY + headerRowH, contentW);

  items.forEach((purchase, idx) => {
    const ry = startY + headerRowH + idx * rowH;
    if (idx > 0) {
      drawDividerH(ctx, pad + 16, ry, contentW - 32);
    }

    const midY = ry + rowH / 2;
    const meta = getPurchaseKindMeta(purchase.kind);

    // Row number
    ctx.font = `500 13px "${FONTS.mono}", monospace`;
    ctx.fillStyle = idx < 3 ? COLORS.accent : COLORS.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1).padStart(2, '0'), colIdxX, midY);

    // Player head directly on row surface (clean rounded clip, NO extra outer box)
    const head = heads[idx];
    const avatarSize = 28;
    const avatarY = Math.round(midY - avatarSize / 2);
    if (head) {
      ctx.save();
      traceRoundedRect(ctx, colPlayerX, avatarY, avatarSize, avatarSize, 4);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, colPlayerX, avatarY, avatarSize, avatarSize);
      ctx.restore();
      ctx.imageSmoothingEnabled = true;
    }

    // Player name
    ctx.font = `600 15px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'left';
    ctx.fillText(
      truncateTextToWidth(ctx, purchase.player, 270),
      colPlayerX + avatarSize + 12,
      midY
    );

    // Monochrome/brand glyph + product name + flat category tag
    drawMonoGlyph(
      ctx,
      [...meta.glyph],
      colProductX,
      Math.round(midY - 8),
      2,
      meta.accent ? COLORS.accent : COLORS.textMuted
    );

    ctx.font = `500 14px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = meta.accent ? COLORS.accent : COLORS.textSecondary;
    ctx.fillText(
      truncateTextToWidth(ctx, purchase.product, 360),
      colProductX + 26,
      midY
    );

    // Relative time (monospace)
    ctx.font = `400 13px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(formatRelativeTr(purchase.at), colTimeX, midY);
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `Son ${items.length} işlem gösteriliyor`,
    'market.trduels.com/pages/tesmp',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /market — Clean Store Catalog Grid Card
// ============================================================================

export async function renderMarketCard(items: TesmpMarketItem[]): Promise<Buffer> {
  const WIDTH = 1040;
  const cols = items.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const cellH = 172;
  const gridH = rows * cellH;
  const HEIGHT = 128 + gridH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const images = await Promise.all(
    items.map((item) => loadRemoteImage(item.image, 6_000))
  );

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: 'Öne Çıkan Ürünler',
    title: 'TeSMP Mağaza',
    brandText: 'MARKET.TRDUELS.COM',
  });

  const pad = 32;
  const contentW = WIDTH - pad * 2;
  const cellW = Math.floor(contentW / cols);

  // Single unified catalog container separated by 1px internal hairlines
  drawSurface(ctx, pad, startY, contentW, gridH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  for (let c = 1; c < cols; c++) {
    drawDividerV(ctx, pad + c * cellW, startY + 14, gridH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawDividerH(ctx, pad + 18, startY + r * cellH, contentW - 36);
  }

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = pad + col * cellW;
    const cw = col === cols - 1 ? pad + contentW - cx : cellW;
    const cy = startY + row * cellH;

    // Product artwork (rounded clip directly on surface, NO boxed container)
    const imgSize = 76;
    const imgX = cx + 22;
    const imgY = cy + 22;
    const img = images[idx];

    if (img) {
      ctx.save();
      traceRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 6);
      ctx.clip();
      ctx.fillStyle = '#0B0B0D';
      ctx.fillRect(imgX, imgY, imgSize, imgSize);
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);
      ctx.restore();
      traceRoundedRect(ctx, imgX + 0.5, imgY + 0.5, imgSize - 1, imgSize - 1, 6);
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const infoX = imgX + imgSize + 16;
    const infoMaxW = cx + cw - infoX - 20;

    ctx.font = `600 11px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateTextToWidth(ctx, item.section.toLocaleUpperCase('tr-TR'), infoMaxW),
      infoX,
      imgY + 4
    );

    ctx.font = `600 17px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textPrimary;
    const nameLines = wrapText(ctx, item.name, infoMaxW, 2);
    nameLines.forEach((line, li) => {
      ctx.fillText(line, infoX, imgY + 24 + li * 22);
    });

    // Price row at bottom of cell (tabular mono number + crisp Inter ₺ glyph)
    const priceY = cy + cellH - 36;
    const numStr = item.price.toLocaleString('tr-TR');
    ctx.font = `700 22px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, cx + 22, priceY);
    const numW = ctx.measureText(numStr).width;
    ctx.font = `600 18px "${FONTS.sans}", sans-serif`;
    ctx.fillText(` ₺${item.from ? '+' : ''}`, cx + 22 + numW, priceY);

    if (item.oldPrice != null && item.oldPrice > item.price) {
      const oldText = formatTry(item.oldPrice);
      ctx.font = `400 13px "${FONTS.mono}", monospace`;
      ctx.fillStyle = COLORS.textDim;
      ctx.textAlign = 'right';
      const oldW = ctx.measureText(oldText).width;
      const rightX = cx + cw - 22;
      ctx.fillText(oldText, rightX, priceY);
      ctx.fillStyle = COLORS.negative;
      ctx.fillRect(rightX - oldW, priceY, oldW, 1);
    } else if (item.from) {
      ctx.font = `500 11px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textDim;
      ctx.textAlign = 'right';
      ctx.fillText('başlangıç fiyatı', cx + cw - 22, priceY);
    }
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'Rütbeler, Shard paketleri ve kasa anahtarları',
    'market.trduels.com/pages/tesmp',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 5. /guncellemeler — Clean Changelog / Blog Feed Card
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
    const summaryLines = wrapText(probe, post.summary, contentW - 48, 3);
    const height = 56 + summaryLines.length * 21 + 20;
    return { post, summaryLines, height };
  });

  const listH = prepared.reduce((acc, item) => acc + item.height, 0);
  const HEIGHT = 128 + listH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: isUpdates ? 'Yama Notları' : 'Blog & Rehberler',
    title: isUpdates ? 'Son Güncellemeler' : 'Blog & Rehberler',
  });

  // Single unified feed surface with 1px row dividers
  drawSurface(ctx, pad, startY, contentW, listH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  let cursorY = startY;
  prepared.forEach(({ post, summaryLines, height }, idx) => {
    if (idx > 0) {
      drawDividerH(ctx, pad + 20, cursorY, contentW - 40);
    }

    // Publish date (monospace right-aligned)
    const dateStr = formatDateTr(post.published_at);
    ctx.font = `500 12px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(dateStr, pad + contentW - 24, cursorY + 23);

    const dateW = Math.ceil(ctx.measureText(dateStr).width);
    let titleMaxW = contentW - 48 - dateW - 16;

    // Optional version badge (flat, subtle gold tint)
    if (post.version_label) {
      const verStr = `v${post.version_label}`;
      ctx.font = `600 11px "${FONTS.mono}", monospace`;
      const verBadgeW = Math.ceil(ctx.measureText(verStr).width) + 20;
      const verX = pad + contentW - 24 - dateW - 12 - verBadgeW;
      drawBadge(ctx, verX, cursorY + 18, verStr, {
        fill: COLORS.accentBg,
        border: COLORS.accentBorder,
        textColor: COLORS.accent,
        height: 22,
        fontSize: 11,
        mono: true,
      });
      titleMaxW = verX - (pad + 24) - 16;
    }

    // Post title
    ctx.font = `600 18px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateTextToWidth(ctx, post.title, titleMaxW),
      pad + 24,
      cursorY + 20
    );

    // Summary
    ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    summaryLines.forEach((line, li) => {
      ctx.fillText(line, pad + 24, cursorY + 48 + li * 21);
    });

    cursorY += height;
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    isUpdates ? 'TeSMP Güncelleme Geçmişi' : 'TeSMP Rehber Arşivi',
    isUpdates ? 'tesmp.net/guncellemeler' : 'tesmp.net/blog',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /kurallar — Clean Rules Grid Card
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
    rowHeights.push(Math.max(88, 52 + maxLines * 20 + 18));
  }

  const gridH = rowHeights.reduce((a, b) => a + b, 0);
  const HEIGHT = 152 + gridH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: 'Sunucu Kuralları',
    title: page.title || 'Oyun Kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
  });

  // Single unified container with clean 1px grid hairlines
  drawSurface(ctx, pad, startY, contentW, gridH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  drawDividerV(ctx, pad + colW, startY + 14, gridH - 28);

  let cursorY = startY;
  for (let r = 0; r < rows; r++) {
    const rh = rowHeights[r];
    if (r > 0) {
      drawDividerH(ctx, pad + 18, cursorY, contentW - 36);
    }

    for (let c = 0; c < cols; c++) {
      const item = prepared[r * cols + c];
      if (!item) continue;

      const rx = pad + c * colW;

      // Monospace index number in restrained brand gold (NO nested box)
      ctx.font = `700 14px "${FONTS.mono}", monospace`;
      ctx.fillStyle = COLORS.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(item.rule.number.padStart(2, '0'), rx + 24, cursorY + 20);

      // Rule title
      ctx.font = `600 15px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textPrimary;
      ctx.fillText(
        truncateTextToWidth(ctx, item.rule.title, colW - 80),
        rx + 54,
        cursorY + 20
      );

      // Rule description
      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textMuted;
      item.lines.forEach((line, li) => {
        ctx.fillText(line, rx + 24, cursorY + 46 + li * 20);
      });
    }

    cursorY += rh;
  }

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'İtiraz ve bildirimler için Discord sunucumuzdan ulaşabilirsin',
    'tesmp.net/s/oyun-kurallari',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /modlar — Clean 2-Column Mod Policy Card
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
    let h = 56;
    const measured = blocks.map((block) => {
      h += 28;
      probe.font = `400 13.5px "${FONTS.sans}", sans-serif`;
      const wrappedBullets = block.bullets.map((b) => {
        const lines = wrapText(probe, b, colW - 60, 4);
        h += lines.length * 19 + 8;
        return lines;
      });
      h += 12;
      return { heading: block.heading, wrappedBullets };
    });
    return { totalH: h + 12, measured };
  };

  const leftCol = measureColumn(banned);
  const rightCol = measureColumn(allowed);
  const panelH = Math.max(leftCol.totalH, rightCol.totalH, 380);
  const HEIGHT = 152 + panelH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: 'İstemci Politikası',
    title: 'Yasaklı ve İzin Verilen Modlar',
    subtitle: 'Haksız avantaj sağlayan tüm hile, radar ve otomasyon modları yasaktır.',
  });

  // Unified 2-column comparison surface separated by a single 1px vertical hairline
  drawSurface(ctx, pad, startY, contentW, panelH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  drawDividerV(ctx, pad + colW, startY + 16, panelH - 32);

  const drawColumn = (
    x: number,
    badgeText: string,
    semanticColor: string,
    semanticBg: string,
    semanticBorder: string,
    measured: Array<{ heading: string; wrappedBullets: string[][] }>
  ): void => {
    drawBadge(ctx, x + 24, startY + 20, badgeText, {
      fill: semanticBg,
      border: semanticBorder,
      textColor: semanticColor,
      dotColor: semanticColor,
      height: 24,
      fontSize: 11,
    });

    let cy = startY + 60;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (const block of measured) {
      ctx.font = `600 14px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textPrimary;
      ctx.fillText(block.heading, x + 24, cy);
      cy += 26;

      ctx.font = `400 13.5px "${FONTS.sans}", sans-serif`;
      for (const bulletLines of block.wrappedBullets) {
        // Minimal semantic dash dot
        ctx.fillStyle = semanticColor;
        ctx.fillRect(x + 25, cy + 7, 4, 4);

        ctx.fillStyle = COLORS.textMuted;
        bulletLines.forEach((line, li) => {
          ctx.fillText(line, x + 38, cy + li * 19);
        });
        cy += bulletLines.length * 19 + 8;
      }
      cy += 12;
    }
  };

  drawColumn(
    pad,
    'Yasaklı Modlar',
    COLORS.negative,
    COLORS.negativeBg,
    COLORS.negativeBorder,
    leftCol.measured
  );

  drawColumn(
    pad + colW,
    'İzin Verilenler & Xaero',
    COLORS.positive,
    COLORS.positiveBg,
    COLORS.positiveBorder,
    rightCol.measured
  );

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'Emin olmadığın modları kullanmadan önce Discord üzerinden sor',
    'tesmp.net/blog/yasakli-modlar',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 8. /oyunkomutlari — Clean In-Game Command Reference Cards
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
    const height = Math.max(46, 20 + descLines.length * 19);
    return { section: entry.section, cmd, descLines, height };
  });

  const listH = prepared.reduce((a, b) => a + b.height, 0);
  const HEIGHT = 152 + listH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: options.badge,
    title: options.title,
    subtitle: options.subtitle,
  });

  // Unified command list surface with crisp 1px horizontal dividers
  drawSurface(ctx, pad, startY, contentW, listH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  let cursorY = startY;
  prepared.forEach((item, idx) => {
    if (idx > 0) {
      drawDividerH(ctx, pad + 18, cursorY, contentW - 36);
    }

    if (item.cmd) {
      ctx.font = `600 14px "${FONTS.mono}", monospace`;
      ctx.fillStyle = COLORS.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        truncateTextToWidth(ctx, item.cmd, 290),
        pad + 22,
        cursorY + item.height / 2
      );

      const descX = pad + 324;
      ctx.font = `400 14px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textSecondary;
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 19;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        ctx.fillText(l, descX, startTextY + li * 19);
      });
    } else {
      ctx.font = `400 13.5px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 19;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        ctx.fillText(l, pad + 22, startTextY + li * 19);
      });
    }

    if (item.section) {
      ctx.font = `500 11px "${FONTS.sans}", sans-serif`;
      ctx.fillStyle = COLORS.textDim;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.section, pad + contentW - 22, cursorY + item.height / 2);
    }

    cursorY += item.height;
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${options.entries.length} kayıt listelendi`,
    'tesmp.net/s/komutlar',
    COLORS.textMuted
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
  const cellH = 122;
  const gridH = rows * cellH;
  const HEIGHT = 152 + gridH + 68;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCleanHeader(ctx, WIDTH, {
    eyebrow: 'Oyun İçi Rehber',
    title: 'Oyun İçi Komutlar',
    subtitle:
      'Detaylı açıklamalar için /oyunkomutlari kategori:<başlık> veya ara:<kelime> kullan.',
  });

  // Single unified 3x4 grid surface with crisp 1px dividers (NO rainbow top stripes)
  drawSurface(ctx, pad, startY, contentW, gridH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  for (let c = 1; c < cols; c++) {
    drawDividerV(ctx, pad + c * cellW, startY + 14, gridH - 28);
  }
  for (let r = 1; r < rows; r++) {
    drawDividerH(ctx, pad + 18, startY + r * cellH, contentW - 36);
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

    // Section title + count
    ctx.font = `600 12px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateTextToWidth(ctx, section.title, cw - 60),
      cx + 20,
      cy + 18
    );

    ctx.font = `500 12px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(String(cmdOnly.length), cx + cw - 20, cy + 18);

    // Subcommand-preserving monospace preview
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
    ctx.fillStyle = COLORS.textSecondary;
    ctx.textAlign = 'left';
    const previewLines = wrapText(ctx, preview, cw - 40, 3).map((line) =>
      line.replace(/\s*·\s*$/, '').replace(/^\s*·\s*/, '')
    );
    previewLines.forEach((line, li) => {
      ctx.fillText(line, cx + 20, cy + 44 + li * 20);
    });
  });

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${sections.length} kategori · Detay için kategori seç`,
    'tesmp.net/s/komutlar',
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

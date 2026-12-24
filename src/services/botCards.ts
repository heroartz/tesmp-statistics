import {
  FONT_FAMILY,
  ICONS,
  createMcCanvas,
  drawCardBase,
  drawCardFooter,
  drawCardHeader,
  drawMinecraftBar,
  drawMinecraftPanel,
  drawPixelSprite,
  drawPixelText,
  formatDateTr,
  formatNumber,
  formatRelativeTr,
  formatTry,
  loadRemoteImage,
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
// 1. /ping — Minecraft Signal & Latency Card
// ============================================================================

export function renderPingCard(
  botLatencyMs: number,
  apiLatencyMs: number
): Buffer {
  const WIDTH = 880;
  const HEIGHT = 390;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const effectivePing = Math.max(
    botLatencyMs,
    apiLatencyMs >= 0 ? apiLatencyMs : 0
  );

  let bars = 5;
  let qualityLabel = 'MÜKEMMEL';
  let qualityColor = '#55ff55';
  let qualityBg = '#143822';

  if (effectivePing > 350) {
    bars = 1;
    qualityLabel = 'ÇOK YÜKSEK';
    qualityColor = '#ff5555';
    qualityBg = '#47151b';
  } else if (effectivePing > 220) {
    bars = 2;
    qualityLabel = 'YÜKSEK';
    qualityColor = '#f97316';
    qualityBg = '#43200c';
  } else if (effectivePing > 130) {
    bars = 3;
    qualityLabel = 'ORTA';
    qualityColor = '#ffd23f';
    qualityBg = '#3b2e0c';
  } else if (effectivePing > 75) {
    bars = 4;
    qualityLabel = 'İYİ';
    qualityColor = '#86efac';
    qualityBg = '#143822';
  }

  drawCardBase(ctx, WIDTH, HEIGHT);
  const startY = drawCardHeader(ctx, WIDTH, {
    badge: `BAĞLANTI: ${qualityLabel}`,
    badgeBg: qualityBg,
    badgeBorder: qualityColor,
    badgeText: qualityColor,
    title: 'Bot Gecikme Durumu',
    icon: ICONS.beacon,
  });

  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const signalBoxW = 148;
  const gap = 16;
  const statW = Math.floor((contentW - signalBoxW - gap * 2) / 2);
  const boxH = 128;

  // Classic Minecraft 5-bar signal meter slot
  drawMinecraftPanel(ctx, padX, startY, signalBoxW, boxH, {
    fill: '#141720',
    outerBorder: '#08090d',
    accentTop: qualityColor,
    recessed: true,
  });

  const barW = 14;
  const barGap = 8;
  const totalBarsW = 5 * barW + 4 * barGap;
  const barsStartX = padX + Math.floor((signalBoxW - totalBarsW) / 2);
  const barsBaseY = startY + boxH - 22;

  for (let i = 0; i < 5; i++) {
    const bh = 18 + i * 15;
    const bx = barsStartX + i * (barW + barGap);
    const by = barsBaseY - bh;
    const active = i < bars;

    ctx.fillStyle = '#07090d';
    ctx.fillRect(bx - 2, by - 2, barW + 4, bh + 4);
    ctx.fillStyle = active ? qualityColor : '#252a38';
    ctx.fillRect(bx, by, barW, bh);
    if (active) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(bx, by, barW, 4);
    }
  }

  // Bot latency slot
  const botX = padX + signalBoxW + gap;
  drawMinecraftPanel(ctx, botX, startY, statW, boxH, {
    fill: '#161923',
    outerBorder: '#08090d',
    accentTop: '#55ff55',
    recessed: true,
  });
  drawPixelSprite(ctx, ICONS.clock.grid, ICONS.clock.palette, botX + statW - 44, startY + 16, 4);
  ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(ctx, 'BOT GECİKMESİ', botX + 18, startY + 20, '#9ca3af', 1);
  ctx.font = `700 40px "${FONT_FAMILY}", sans-serif`;
  drawPixelText(ctx, `${botLatencyMs} ms`, botX + 18, startY + 52, '#86efac', 2);

  // Discord WS latency slot
  const apiX = botX + statW + gap;
  const apiW = padX + contentW - apiX;
  drawMinecraftPanel(ctx, apiX, startY, apiW, boxH, {
    fill: '#161923',
    outerBorder: '#08090d',
    accentTop: '#38bdf8',
    recessed: true,
  });
  drawPixelSprite(ctx, ICONS.star.grid, ICONS.star.palette, apiX + apiW - 44, startY + 16, 4);
  ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
  drawPixelText(ctx, 'DISCORD API (WS)', apiX + 18, startY + 20, '#9ca3af', 1);
  ctx.font = `700 40px "${FONT_FAMILY}", sans-serif`;
  drawPixelText(
    ctx,
    apiLatencyMs >= 0 ? `${apiLatencyMs} ms` : 'Ölçülüyor',
    apiX + 18,
    startY + 52,
    '#7dd3fc',
    2
  );

  // Quality bar
  const qBarY = startY + boxH + 16;
  drawMinecraftBar(ctx, padX, qBarY, contentW, 14, bars / 5, {
    fillColor: qualityColor,
    highlightColor: '#ffffff',
    segments: 5,
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'TeSMP Statistics Bot • Discord Gateway',
    `Sinyal: ${bars}/5`,
    qualityColor
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 2. /sunucu — Minecraft Server Network Status Card
// ============================================================================

function getRealmMeta(key: string): {
  label: string;
  accent: string;
  icon: PixelSprite;
} {
  const lower = key.toLowerCase();
  if (lower === 'smp-lobi') {
    return { label: 'Lobi', accent: '#38bdf8', icon: ICONS.beacon };
  }
  if (lower === 'smp-nether') {
    return { label: 'Nether', accent: '#ef4444', icon: ICONS.nether };
  }
  if (lower === 'smp-end') {
    return { label: 'End', accent: '#c084fc', icon: ICONS.shard };
  }
  const owMatch = /^smp-overworld-(\d+)$/.exec(lower);
  if (owMatch) {
    return {
      label: `Overworld ${owMatch[1]}`,
      accent: '#4ade80',
      icon: ICONS.block,
    };
  }
  return {
    label: key
      .replace(/^smp-/, '')
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' '),
    accent: '#ffd23f',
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
  const WIDTH = 1080;
  const topStatsH = 104;
  const realmCardH = 106;
  const realmGap = 14;
  const gridHeight = rows * realmCardH + (rows - 1) * realmGap;
  const HEIGHT = Math.max(540, 140 + topStatsH + 38 + gridHeight + 92);

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: status.live ? 'SUNUCU AKTİF' : 'SUNUCU ÇEVRİMDIŞI',
    badgeBg: status.live ? '#123420' : '#47151b',
    badgeBorder: status.live ? '#55ff55' : '#ff5555',
    badgeText: status.live ? '#86efac' : '#ff8a8a',
    title: 'TeSMP Sunucu Durumu',
    icon: ICONS.emerald,
  });

  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const topGap = 14;
  const topCardW = Math.floor((contentW - topGap * 2) / 3);

  const heroCards = [
    {
      label: 'AKTİF OYUNCU',
      value: formatNumber(status.online),
      accent: status.live ? '#55ff55' : '#ff5555',
      valueColor: status.live ? '#86efac' : '#ff9e9e',
      icon: ICONS.creeper,
    },
    {
      label: 'SUNUCU ADRESİ',
      value: status.address,
      accent: '#ffd23f',
      valueColor: '#ffe57f',
      icon: ICONS.beacon,
    },
    {
      label: 'JAVA SÜRÜMÜ',
      value: status.java_version || 'Güncel',
      accent: '#38bdf8',
      valueColor: '#bae6fd',
      icon: ICONS.pickaxe,
    },
  ];

  heroCards.forEach((card, idx) => {
    const cx = padX + idx * (topCardW + topGap);
    const cw = idx === heroCards.length - 1 ? padX + contentW - cx : topCardW;
    drawMinecraftPanel(ctx, cx, startY, cw, topStatsH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentTop: card.accent,
      recessed: true,
    });
    drawPixelSprite(ctx, card.icon.grid, card.icon.palette, cx + cw - 44, startY + 16, 4);

    ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, card.label, cx + 16, startY + 18, '#9ca3af', 1);

    const fontSize = card.value.length > 12 ? 26 : 34;
    ctx.font = `700 ${fontSize}px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, card.value, cx + 16, startY + 48, card.valueColor, 2);
  });

  // Section header
  const secY = startY + topStatsH + 18;
  ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(ctx, 'ALT SUNUCU DAĞILIMI', padX, secY, '#ffd23f', 2);

  // Realm Grid
  const gridY = secY + 28;
  const realmW = Math.floor((contentW - realmGap * (cols - 1)) / cols);
  const maxRealmPlayers = Math.max(1, ...entries.map(([, c]) => c));

  entries.forEach(([key, count], idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const rx = padX + col * (realmW + realmGap);
    const rw = col === cols - 1 ? padX + contentW - rx : realmW;
    const ry = gridY + row * (realmCardH + realmGap);
    const meta = getRealmMeta(key);

    drawMinecraftPanel(ctx, rx, ry, rw, realmCardH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentLeft: meta.accent,
      recessed: true,
    });

    // Icon box
    drawMinecraftPanel(ctx, rx + 16, ry + 16, 44, 44, {
      fill: '#0f121a',
      outerBorder: '#07080b',
      recessed: true,
    });
    drawPixelSprite(ctx, meta.icon.grid, meta.icon.palette, rx + 22, ry + 22, 4);

    // Realm name
    ctx.font = `700 20px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, meta.label, rx + 72, ry + 16, '#f8fafc', 2);

    // Player count + share
    const share = status.online > 0 ? Math.round((count / status.online) * 100) : 0;
    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(
      ctx,
      `${formatNumber(count)} oyuncu  (%${share})`,
      rx + 72,
      ry + 42,
      meta.accent,
      1
    );

    // Mini XP distribution bar
    drawMinecraftBar(ctx, rx + 16, ry + 76, rw - 32, 12, count / maxRealmPlayers, {
      fillColor: meta.accent,
      highlightColor: 'rgba(255, 255, 255, 0.45)',
      segments: 8,
    });
  });

  const leftFooter = discordStats
    ? `Discord Topluluğu: ${formatNumber(discordStats.members)} üye (${formatNumber(discordStats.online)} çevrimiçi)`
    : 'Canlı Sunucu Verisi • tesmp.net';

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    leftFooter,
    `${entries.length} Alt Sunucu • play.tesmp.net`,
    '#ffd23f'
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /satinalimlar — Minecraft Recent Purchases Ledger Card
// ============================================================================

function getPurchaseMeta(kind: string): {
  label: string;
  accent: string;
  bg: string;
  text: string;
  icon: PixelSprite;
} {
  switch (kind) {
    case 'rank':
      return {
        label: 'RÜTBE',
        accent: '#ffd23f',
        bg: '#3b2e0c',
        text: '#ffe57f',
        icon: ICONS.crown,
      };
    case 'key':
      return {
        label: 'ANAHTAR',
        accent: '#f59e0b',
        bg: '#3b220a',
        text: '#fde68a',
        icon: ICONS.key,
      };
    case 'shard':
      return {
        label: 'SHARD',
        accent: '#c084fc',
        bg: '#2f1942',
        text: '#e9d5ff',
        icon: ICONS.shard,
      };
    default:
      return {
        label: 'ÜRÜN',
        accent: '#38bdf8',
        bg: '#132a36',
        text: '#bae6fd',
        icon: ICONS.emerald,
      };
  }
}

export async function renderPurchasesCard(
  purchases: TesmpRecentPurchase[],
  filterTitle?: string
): Promise<Buffer> {
  const items = purchases.slice(0, 10);
  const WIDTH = 1080;
  const rowH = 56;
  const rowGap = 10;
  const rowsHeight = items.length * rowH + Math.max(0, items.length - 1) * rowGap;
  const HEIGHT = 140 + rowsHeight + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  // Fetch player heads in parallel
  const heads = await Promise.all(
    items.map((item) => loadRemoteImage(getPlayerHeadUrl(item.player, 64), 5_000))
  );

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: filterTitle ? `MAĞAZA • ${filterTitle}` : 'MAĞAZA KAYITLARI',
    badgeBg: '#3b2e0c',
    badgeBorder: '#ffd23f',
    badgeText: '#ffe57f',
    title: 'Son Satın Alımlar',
    brandText: 'MARKET.TRDUELS.COM',
    icon: ICONS.crown,
  });

  const padX = 28;
  const contentW = WIDTH - padX * 2;

  items.forEach((purchase, idx) => {
    const ry = startY + idx * (rowH + rowGap);
    const meta = getPurchaseMeta(purchase.kind);

    drawMinecraftPanel(ctx, padX, ry, contentW, rowH, {
      fill: idx % 2 === 0 ? '#161923' : '#131620',
      outerBorder: '#08090d',
      accentLeft: meta.accent,
      recessed: true,
    });

    // Rank # badge
    ctx.font = `700 18px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawPixelText(
      ctx,
      `#${idx + 1}`,
      padX + 28,
      ry + rowH / 2 + 1,
      idx < 3 ? '#ffd23f' : '#6b7280',
      2
    );

    // Player 3D head avatar
    const headBoxX = padX + 54;
    const headBoxY = ry + 8;
    drawMinecraftPanel(ctx, headBoxX, headBoxY, 40, 40, {
      fill: '#0e1017',
      outerBorder: '#07080b',
      recessed: true,
    });
    const head = heads[idx];
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, headBoxX + 4, headBoxY + 4, 32, 32);
    }

    // Player name
    ctx.font = `700 22px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    drawPixelText(
      ctx,
      truncateTextToWidth(ctx, purchase.player, 240),
      headBoxX + 52,
      ry + rowH / 2 + 1,
      '#ffffff',
      2
    );

    // Product badge pill (middle)
    const pillX = padX + 365;
    ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
    const prodText = truncateTextToWidth(ctx, purchase.product, 360);
    const pillW = Math.min(430, Math.ceil(ctx.measureText(prodText).width) + 56);
    drawMinecraftPanel(ctx, pillX, ry + 10, pillW, 36, {
      fill: meta.bg,
      outerBorder: '#07080b',
      topHighlight: meta.accent,
      bottomShadow: '#0b0c10',
    });
    drawPixelSprite(ctx, meta.icon.grid, meta.icon.palette, pillX + 10, ry + 16, 3);
    ctx.textAlign = 'left';
    drawPixelText(ctx, prodText, pillX + 42, ry + rowH / 2 + 1, meta.text, 1);

    // Relative time on right
    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'right';
    drawPixelText(
      ctx,
      formatRelativeTr(purchase.at),
      padX + contentW - 18,
      ry + rowH / 2 + 1,
      '#9ca3af',
      1
    );
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `Toplam ${items.length} son satın alım listeleniyor`,
    'market.trduels.com/pages/tesmp',
    '#ffd23f'
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /market — Minecraft Store Showcase Grid Card
// ============================================================================

export async function renderMarketCard(items: TesmpMarketItem[]): Promise<Buffer> {
  const WIDTH = 1080;
  const cols = items.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const cardH = 210;
  const gap = 16;
  const gridH = rows * cardH + (rows - 1) * gap;
  const HEIGHT = 144 + gridH + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const images = await Promise.all(
    items.map((item) => loadRemoteImage(item.image, 6_000))
  );

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: 'ÖNE ÇIKAN ÜRÜNLER',
    badgeBg: '#3b2e0c',
    badgeBorder: '#ffd23f',
    badgeText: '#ffe57f',
    title: 'TeSMP Mağaza',
    brandText: 'MARKET.TRDUELS.COM',
    icon: ICONS.emerald,
  });

  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const cardW = Math.floor((contentW - gap * (cols - 1)) / cols);

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = padX + col * (cardW + gap);
    const cw = col === cols - 1 ? padX + contentW - cx : cardW;
    const cy = startY + row * (cardH + gap);

    const sectionLower = item.section.toLocaleLowerCase('tr-TR');
    const accent = sectionLower.includes('rütbe')
      ? '#ffd23f'
      : sectionLower.includes('shard')
        ? '#c084fc'
        : '#4ade80';

    drawMinecraftPanel(ctx, cx, cy, cw, cardH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentTop: accent,
      recessed: true,
    });

    // Artwork stage
    const imgBoxX = cx + 16;
    const imgBoxY = cy + 18;
    const imgBoxSize = 96;
    drawMinecraftPanel(ctx, imgBoxX, imgBoxY, imgBoxSize, imgBoxSize, {
      fill: '#0e1017',
      outerBorder: '#07080b',
      recessed: true,
    });

    const img = images[idx];
    if (img) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, imgBoxX + 8, imgBoxY + 8, imgBoxSize - 16, imgBoxSize - 16);
      ctx.imageSmoothingEnabled = false;
    } else {
      drawPixelSprite(ctx, ICONS.crown.grid, ICONS.crown.palette, imgBoxX + 24, imgBoxY + 24, 6);
    }

    // Category tag + Product name
    const infoX = imgBoxX + imgBoxSize + 14;
    const infoMaxW = cx + cw - infoX - 14;

    ctx.font = `600 14px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(
      ctx,
      truncateTextToWidth(ctx, item.section.toLocaleUpperCase('tr-TR'), infoMaxW),
      infoX,
      imgBoxY + 4,
      accent,
      1
    );

    ctx.font = `700 22px "${FONT_FAMILY}", sans-serif`;
    const nameLines = wrapText(ctx, item.name, infoMaxW, 2);
    nameLines.forEach((line, li) => {
      drawPixelText(ctx, line, infoX, imgBoxY + 26 + li * 26, '#ffffff', 2);
    });

    // Bottom price bar inside product card
    const priceBarY = cy + cardH - 54;
    drawMinecraftPanel(ctx, cx + 16, priceBarY, cw - 32, 38, {
      fill: '#10131c',
      outerBorder: '#07080b',
      recessed: true,
    });

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const priceLabel = `${formatTry(item.price)}${item.from ? ' +' : ''}`;
    ctx.font = `700 22px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, priceLabel, cx + 28, priceBarY + 20, '#ffd23f', 2);

    if (item.oldPrice != null && item.oldPrice > item.price) {
      const oldText = formatTry(item.oldPrice);
      ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'right';
      const oldW = ctx.measureText(oldText).width;
      const oldX = cx + cw - 28;
      drawPixelText(ctx, oldText, oldX, priceBarY + 20, '#9ca3af', 1);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(oldX - oldW - 2, priceBarY + 19, oldW + 4, 2);
    } else if (item.from) {
      ctx.font = `600 14px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'right';
      drawPixelText(ctx, 'BAŞLANGIÇ', cx + cw - 28, priceBarY + 20, '#9ca3af', 1);
    }
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'Rütbeler, Shard paketleri ve kasa anahtarları',
    'market.trduels.com/pages/tesmp',
    '#ffd23f'
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 5. /guncellemeler — Minecraft Changelog & Blog Board Card
// ============================================================================

export function renderPostsCard(
  posts: TesmpPostSummary[],
  category: 'guncelleme' | 'blog'
): Buffer {
  const isUpdates = category === 'guncelleme';
  const WIDTH = 1080;
  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const cardGap = 14;

  // Measure wrapped summaries first so height is exact
  const probe = createMcCanvas(WIDTH, 200).ctx;
  const prepared = posts.map((post) => {
    probe.font = `400 17px "${FONT_FAMILY}", sans-serif`;
    const summaryLines = wrapText(probe, post.summary, contentW - 44, 3);
    const height = 66 + summaryLines.length * 24 + 18;
    return { post, summaryLines, height };
  });

  const listHeight =
    prepared.reduce((acc, item) => acc + item.height, 0) +
    Math.max(0, prepared.length - 1) * cardGap;
  const HEIGHT = 144 + listHeight + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const accent = isUpdates ? '#ffd23f' : '#38bdf8';
  const startY = drawCardHeader(ctx, WIDTH, {
    badge: isUpdates ? 'YAMA NOTLARI' : 'REHBER & BLOG',
    badgeBg: isUpdates ? '#3b2e0c' : '#132a36',
    badgeBorder: accent,
    badgeText: isUpdates ? '#ffe57f' : '#bae6fd',
    title: isUpdates ? 'TeSMP Son Güncellemeler' : 'TeSMP Blog & Rehberler',
    icon: ICONS.book,
  });

  let cursorY = startY;
  prepared.forEach(({ post, summaryLines, height }) => {
    drawMinecraftPanel(ctx, padX, cursorY, contentW, height, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentLeft: accent,
      recessed: true,
    });

    // Date pill top-right
    const dateStr = formatDateTr(post.published_at);
    ctx.font = `600 14px "${FONT_FAMILY}", sans-serif`;
    const dateW = Math.ceil(ctx.measureText(dateStr).width) + 20;
    const dateX = padX + contentW - 18 - dateW;
    drawMinecraftPanel(ctx, dateX, cursorY + 14, dateW, 28, {
      fill: '#10131c',
      outerBorder: '#07080b',
      recessed: true,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawPixelText(ctx, dateStr, dateX + dateW / 2, cursorY + 28, '#cbd5e1', 1);

    // Optional version badge next to date
    let titleMaxW = dateX - (padX + 24) - 12;
    if (post.version_label) {
      const verStr = `v${post.version_label}`;
      const verW = Math.ceil(ctx.measureText(verStr).width) + 18;
      const verX = dateX - verW - 8;
      drawMinecraftPanel(ctx, verX, cursorY + 14, verW, 28, {
        fill: '#3b2e0c',
        outerBorder: '#07080b',
        topHighlight: '#ffd23f',
        bottomShadow: '#141007',
      });
      drawPixelText(ctx, verStr, verX + verW / 2, cursorY + 28, '#ffe57f', 1);
      titleMaxW = verX - (padX + 24) - 12;
    }

    // Post title
    ctx.font = `700 24px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(
      ctx,
      truncateTextToWidth(ctx, post.title, titleMaxW),
      padX + 22,
      cursorY + 16,
      '#ffffff',
      2
    );

    // Summary lines
    ctx.font = `400 17px "${FONT_FAMILY}", sans-serif`;
    summaryLines.forEach((line, li) => {
      drawPixelText(ctx, line, padX + 22, cursorY + 54 + li * 24, '#cbd5e1', 1);
    });

    cursorY += height + cardGap;
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    isUpdates ? 'Tüm güncelleme notları' : 'Tüm blog ve rehber yazıları',
    isUpdates ? 'tesmp.net/guncellemeler' : 'tesmp.net/blog',
    accent
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /kurallar — Minecraft Spawn Rules Board Card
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
  const WIDTH = 1080;
  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const cols = 2;
  const gap = 14;
  const cardW = Math.floor((contentW - gap) / cols);

  const probe = createMcCanvas(WIDTH, 200).ctx;
  probe.font = `400 16px "${FONT_FAMILY}", sans-serif`;

  const prepared = rules.map((rule) => {
    const lines = wrapText(probe, rule.body, cardW - 36, 4);
    return { rule, lines };
  });

  const rows = Math.max(1, Math.ceil(prepared.length / cols));
  const rowHeights: number[] = [];
  for (let r = 0; r < rows; r++) {
    const left = prepared[r * 2];
    const right = prepared[r * 2 + 1];
    const maxLines = Math.max(left?.lines.length ?? 1, right?.lines.length ?? 1);
    rowHeights.push(Math.max(100, 56 + maxLines * 22 + 16));
  }

  const totalGridH =
    rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rows - 1) * gap;
  const HEIGHT = 166 + totalGridH + 82;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: 'SUNUCU KURALLARI',
    badgeBg: '#47151b',
    badgeBorder: '#ff5555',
    badgeText: '#ff8a8a',
    title: page.title || 'Oyun Kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
    icon: ICONS.shield,
  });

  let cursorY = startY;
  for (let r = 0; r < rows; r++) {
    const rh = rowHeights[r];
    for (let c = 0; c < cols; c++) {
      const item = prepared[r * cols + c];
      if (!item) continue;

      const rx = padX + c * (cardW + gap);
      const rw = c === cols - 1 ? padX + contentW - rx : cardW;

      drawMinecraftPanel(ctx, rx, cursorY, rw, rh, {
        fill: '#161923',
        outerBorder: '#08090d',
        accentLeft: '#ef4444',
        recessed: true,
      });

      // Numbered red/gold badge
      drawMinecraftPanel(ctx, rx + 16, cursorY + 14, 34, 30, {
        fill: '#47151b',
        outerBorder: '#07080b',
        topHighlight: '#ff5555',
        bottomShadow: '#1c080a',
      });
      ctx.font = `700 18px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawPixelText(ctx, item.rule.number, rx + 33, cursorY + 30, '#ffd23f', 1);

      // Rule Title
      ctx.font = `700 20px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'left';
      drawPixelText(
        ctx,
        truncateTextToWidth(ctx, item.rule.title, rw - 76),
        rx + 60,
        cursorY + 29,
        '#ffffff',
        2
      );

      // Rule Body
      ctx.font = `400 16px "${FONT_FAMILY}", sans-serif`;
      ctx.textBaseline = 'top';
      item.lines.forEach((line, li) => {
        drawPixelText(ctx, line, rx + 18, cursorY + 54 + li * 22, '#cbd5e1', 1);
      });
    }
    cursorY += rh + gap;
  }

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'İtiraz ve bildirimler için Discord sunucumuzdan ulaşabilirsin',
    'tesmp.net/s/oyun-kurallari',
    '#ff8a8a'
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /modlar — Minecraft Banned & Allowed Mods Comparison Card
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
      const lower = h2.toLocaleLowerCase('tr-TR');
      if (lower.includes('yasak')) {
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
      const h3 = clean.slice(4).trim();
      current = { heading: h3, bullets: [] };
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

    const text = clean.startsWith('- ') ? clean.slice(2).trim() : clean;
    current.bullets.push(text);
  }

  return { banned, allowed };
}

export function renderModsCard(post: TesmpPostDetail): Buffer {
  const { banned, allowed } = parseModsMarkdown(post.body);
  const WIDTH = 1080;
  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const colGap = 16;
  const colW = Math.floor((contentW - colGap) / 2);

  const probe = createMcCanvas(WIDTH, 200).ctx;

  const measureColumn = (blocks: ModSectionBlock[]): {
    totalH: number;
    measured: Array<{ heading: string; wrappedBullets: string[][] }>;
  } => {
    let h = 58; // Column header
    const measured = blocks.map((block) => {
      h += 30; // subheading
      probe.font = `400 15px "${FONT_FAMILY}", sans-serif`;
      const wrappedBullets = block.bullets.map((b) => {
        const lines = wrapText(probe, b, colW - 56, 4);
        h += lines.length * 20 + 8;
        return lines;
      });
      h += 10;
      return { heading: block.heading, wrappedBullets };
    });
    return { totalH: h + 14, measured };
  };

  const leftCol = measureColumn(banned);
  const rightCol = measureColumn(allowed);
  const panelH = Math.max(leftCol.totalH, rightCol.totalH, 420);
  const HEIGHT = 166 + panelH + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: 'İSTEMCİ KURALLARI',
    badgeBg: '#3b2e0c',
    badgeBorder: '#ffd23f',
    badgeText: '#ffe57f',
    title: 'Yasaklı ve İzin Verilen Modlar',
    subtitle: 'Haksız avantaj sağlayan tüm hile, radar ve makro modları yasaktır.',
    icon: ICONS.anvil,
  });

  const drawColumn = (
    x: number,
    w: number,
    title: string,
    accent: string,
    headerBg: string,
    bulletColor: string,
    measured: Array<{ heading: string; wrappedBullets: string[][] }>
  ): void => {
    drawMinecraftPanel(ctx, x, startY, w, panelH, {
      fill: '#151822',
      outerBorder: '#08090d',
      accentTop: accent,
      recessed: true,
    });

    // Column title bar
    drawMinecraftPanel(ctx, x + 12, startY + 14, w - 24, 34, {
      fill: headerBg,
      outerBorder: '#07080b',
      topHighlight: accent,
      bottomShadow: '#0b0c10',
    });
    ctx.font = `700 18px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawPixelText(ctx, title, x + 24, startY + 32, accent, 2);

    let cy = startY + 60;
    ctx.textBaseline = 'top';

    for (const block of measured) {
      ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
      drawPixelText(ctx, block.heading, x + 18, cy, '#ffffff', 1);
      cy += 28;

      ctx.font = `400 15px "${FONT_FAMILY}", sans-serif`;
      for (const bulletLines of block.wrappedBullets) {
        // Pixel bullet square
        ctx.fillStyle = bulletColor;
        ctx.fillRect(x + 20, cy + 6, 6, 6);

        bulletLines.forEach((line, li) => {
          drawPixelText(ctx, line, x + 34, cy + li * 20, '#d1d5db', 1);
        });
        cy += bulletLines.length * 20 + 8;
      }
      cy += 10;
    }
  };

  drawColumn(
    padX,
    colW,
    '✕  YASAKLI MODLAR',
    '#ff6b6b',
    '#47151b',
    '#ef4444',
    leftCol.measured
  );

  const rightX = padX + colW + colGap;
  drawColumn(
    rightX,
    padX + contentW - rightX,
    '✓  İZİN VERİLENLER & XAERO',
    '#55ff55',
    '#143822',
    '#22c55e',
    rightCol.measured
  );

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'Emin olmadığın modları kullanmadan önce yetkililere sor',
    'tesmp.net/blog/yasakli-modlar',
    '#ffd23f'
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 8. /oyunkomutlari — Minecraft In-Game Commands Reference Cards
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
  const WIDTH = 1080;
  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const rowGap = 8;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const prepared = options.entries.slice(0, 16).map((entry) => {
    const { cmd, desc } = splitCommandLine(entry.line);
    probe.font = `400 16px "${FONT_FAMILY}", sans-serif`;
    const descMaxW = cmd ? contentW - 350 : contentW - 40;
    const descLines = wrapText(probe, desc, Math.max(260, descMaxW), 2);
    const height = Math.max(46, 18 + descLines.length * 21);
    return { section: entry.section, cmd, descLines, height };
  });

  const listH =
    prepared.reduce((a, b) => a + b.height, 0) +
    Math.max(0, prepared.length - 1) * rowGap;
  const HEIGHT = 166 + listH + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: options.badge,
    badgeBg: '#1b2240',
    badgeBorder: '#818cf8',
    badgeText: '#c7d2fe',
    title: options.title,
    subtitle: options.subtitle,
    icon: ICONS.book,
  });

  let cursorY = startY;
  prepared.forEach((item, idx) => {
    drawMinecraftPanel(ctx, padX, cursorY, contentW, item.height, {
      fill: idx % 2 === 0 ? '#161923' : '#131620',
      outerBorder: '#08090d',
      accentLeft: item.cmd ? '#ffd23f' : '#38bdf8',
      recessed: true,
    });

    if (item.cmd) {
      ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const cmdDisplay = truncateTextToWidth(ctx, item.cmd, 290);
      drawPixelText(ctx, cmdDisplay, padX + 18, cursorY + item.height / 2, '#ffd23f', 1);

      const descX = padX + 320;
      ctx.font = `400 16px "${FONT_FAMILY}", sans-serif`;
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 21;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        drawPixelText(ctx, l, descX, startTextY + li * 21, '#e2e8f0', 1);
      });
    } else {
      ctx.font = `400 16px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const blockH = item.descLines.length * 21;
      const startTextY = cursorY + Math.floor((item.height - blockH) / 2);
      item.descLines.forEach((l, li) => {
        drawPixelText(ctx, l, padX + 18, startTextY + li * 21, '#93c5fd', 1);
      });
    }

    if (item.section) {
      ctx.font = `600 12px "${FONT_FAMILY}", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      drawPixelText(ctx, item.section, padX + contentW - 14, cursorY + 6, '#64748b', 0);
    }

    cursorY += item.height + rowGap;
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${options.entries.length} komut/not listelendi`,
    'tesmp.net/s/komutlar',
    '#c7d2fe'
  );

  return canvas.toBuffer('image/png');
}

export function renderCommandsOverviewCard(sections: CommandSection[]): Buffer {
  const WIDTH = 1080;
  const padX = 28;
  const contentW = WIDTH - padX * 2;
  const cols = 3;
  const gap = 14;
  const cardW = Math.floor((contentW - gap * (cols - 1)) / cols);
  const rows = Math.max(1, Math.ceil(sections.length / cols));
  const cardH = 142;
  const gridH = rows * cardH + (rows - 1) * gap;
  const HEIGHT = 166 + gridH + 84;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawCardBase(ctx, WIDTH, HEIGHT);

  const startY = drawCardHeader(ctx, WIDTH, {
    badge: 'OYUN İÇİ REHBER',
    badgeBg: '#1b2240',
    badgeBorder: '#818cf8',
    badgeText: '#c7d2fe',
    title: 'TeSMP Oyun İçi Komutlar',
    subtitle: 'Detay için /oyunkomutlari kategori:<başlık> veya ara:<kelime> kullan.',
    icon: ICONS.book,
  });

  const accents = [
    '#ffd23f',
    '#38bdf8',
    '#4ade80',
    '#f59e0b',
    '#c084fc',
    '#ff6b6b',
  ];

  sections.forEach((section, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = padX + col * (cardW + gap);
    const cw = col === cols - 1 ? padX + contentW - cx : cardW;
    const cy = startY + row * (cardH + gap);
    const accent = accents[idx % accents.length];

    drawMinecraftPanel(ctx, cx, cy, cw, cardH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentTop: accent,
      recessed: true,
    });

    const cmdOnly = section.lines
      .map((l) => splitCommandLine(l).cmd)
      .filter((c): c is string => Boolean(c));

    // Section title + count
    ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(
      ctx,
      truncateTextToWidth(ctx, section.title, cw - 66),
      cx + 14,
      cy + 14,
      accent,
      1
    );

    ctx.font = `600 14px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'right';
    drawPixelText(ctx, `${cmdOnly.length}`, cx + cw - 14, cy + 16, '#9ca3af', 1);

    // Compact wrapped preview of commands (keep subcommands like "/team create", strip "<arg>" placeholders)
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
    const preview = cleanCommands.join('  •  ');
    ctx.font = `400 15px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    const previewLines = wrapText(ctx, preview, cw - 28, 3);
    previewLines.forEach((line, li) => {
      drawPixelText(ctx, line, cx + 14, cy + 44 + li * 24, '#e2e8f0', 1);
    });
  });

  drawCardFooter(
    ctx,
    WIDTH,
    HEIGHT,
    `${sections.length} kategori • Detaylı açıklamalar için kategori seç`,
    'tesmp.net/s/komutlar',
    '#ffd23f'
  );

  return canvas.toBuffer('image/png');
}

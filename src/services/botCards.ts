import {
  CARD_WIDTH,
  FONT_SIZE,
  ICONS_16,
  MC,
  U,
  createMcCanvas,
  drawBackground,
  drawBevelPanel,
  drawHeader,
  drawMcText,
  drawSprite16,
  drawStatItem,
  formatDateTr,
  formatInt,
  formatRelativeTr,
  formatTry,
  loadRemoteImage,
  px,
  setMcFont,
  truncateText,
  wrapText,
  type Sprite16,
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

function buildSignalSprite(bars: number, activeColor: string): Sprite16 {
  const inactive = '#0E0E10';
  const grid = Array.from({ length: 16 }, () => Array(16).fill('.'));
  const specs = [
    { col: 1, h: 3 },
    { col: 4, h: 6 },
    { col: 7, h: 9 },
    { col: 10, h: 12 },
    { col: 13, h: 14 },
  ];

  specs.forEach((spec, idx) => {
    const ch = idx < bars ? 'A' : 'I';
    for (let r = 15 - spec.h; r < 15; r++) {
      grid[r][spec.col] = ch;
      grid[r][spec.col + 1] = ch;
    }
  });

  return {
    grid: grid.map((row) => row.join('')),
    palette: { A: activeColor, I: inactive },
  };
}

export function renderPingCard(
  botLatencyMs: number,
  apiLatencyMs: number
): Buffer {
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px

  const effective = Math.max(botLatencyMs, apiLatencyMs >= 0 ? apiLatencyMs : 0);
  let bars = 5;
  let statusText = 'Bağlantı iyi';
  let statusColor: string = MC.green;

  if (effective > 250) {
    bars = 1;
    statusText = 'Gecikme yüksek';
    statusColor = MC.red;
  } else if (effective > 150) {
    bars = 3;
    statusText = 'Bağlantı orta';
    statusColor = MC.gold;
  } else if (effective > 80) {
    bars = 4;
    statusText = 'Bağlantı iyi';
    statusColor = MC.green;
  }

  const panelH = px(44); // 132 px
  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Bot gecikmesi',
    subtitle: statusText,
  });
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Bot gecikmesi',
    subtitle: statusText,
    subtitleColor: statusColor,
  });

  const contentW = WIDTH - pad * 2;
  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  const innerX = pad + px(10);
  const innerY = startY + px(9);
  const colGap = px(10);
  const colW = Math.floor((contentW - px(20) - colGap) / 2);

  drawStatItem(ctx, {
    x: innerX,
    y: innerY,
    maxWidth: colW,
    icon: buildSignalSprite(bars, statusColor),
    label: 'Bot gecikmesi',
    value: `${formatInt(botLatencyMs)} ms`,
    valueColor: statusColor,
    prominent: true,
  });

  drawStatItem(ctx, {
    x: innerX + colW + colGap,
    y: innerY,
    maxWidth: colW,
    icon: ICONS_16.beacon,
    label: 'Discord API',
    value: apiLatencyMs >= 0 ? `${formatInt(apiLatencyMs)} ms` : 'Ölçülüyor',
    valueColor: MC.text,
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 2. /sunucu — Minecraft Server Status Card
// ============================================================================

function getRealmMeta(key: string): { label: string; icon: Sprite16 } {
  const lower = key.toLowerCase();
  if (lower === 'smp-lobi') return { label: 'Lobi', icon: ICONS_16.beacon };
  if (lower === 'smp-nether') return { label: 'Nether', icon: ICONS_16.nether };
  if (lower === 'smp-end') return { label: 'End', icon: ICONS_16.shard };
  const ow = /^smp-overworld-(\d+)$/.exec(lower);
  if (ow) return { label: `Overworld ${ow[1]}`, icon: ICONS_16.grass };
  return {
    label: key
      .replace(/^smp-/, '')
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' '),
    icon: ICONS_16.emerald,
  };
}

export function renderServerStatusCard(
  status: TesmpServerStatus,
  discordStats: { members: number; online: number } | null
): Buffer {
  const entries = Object.entries(status.servers).sort(([a], [b]) =>
    a.localeCompare(b, 'tr-TR', { numeric: true })
  );

  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const gap = px(8); // 24 px
  const contentW = WIDTH - pad * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Sunucu durumu',
    subtitle: status.live ? 'Çevrimiçi' : 'Çevrimdışı',
  });

  const heroPanelH = px(44); // 132 px
  const cols = 3;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const rowStep = px(32); // 96 px
  const panelPadY = px(8); // 24 px
  const realmPanelH =
    entries.length > 0
      ? panelPadY * 2 +
        (rows - 1) * rowStep +
        FONT_SIZE.label +
        FONT_SIZE.value +
        px(4)
      : px(32);

  const footerSpace = discordStats ? FONT_SIZE.label + px(8) : 0;
  const HEIGHT = startY + heroPanelH + gap + realmPanelH + footerSpace + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Sunucu durumu',
    subtitle: status.live ? 'Çevrimiçi' : 'Çevrimdışı',
    subtitleColor: status.live ? MC.green : MC.red,
  });

  // Panel 1: Hero summary (Aktif oyuncu prominent + Sunucu adresi + Java sürümü)
  drawBevelPanel(ctx, pad, startY, contentW, heroPanelH);

  const innerX = pad + px(8);
  const heroGap = px(6);
  const col1W = px(96); // 288 px
  const col2W = px(134); // 402 px
  const col3W = contentW - px(16) - col1W - col2W - heroGap * 2; // 276 px

  drawStatItem(ctx, {
    x: innerX,
    y: startY + px(9),
    maxWidth: col1W,
    icon: ICONS_16.creeper,
    label: 'Aktif oyuncu',
    value: formatInt(status.online),
    valueColor: MC.gold,
    prominent: true,
  });

  drawStatItem(ctx, {
    x: innerX + col1W + heroGap,
    y: startY + px(9),
    maxWidth: col2W,
    icon: ICONS_16.emerald,
    label: 'Sunucu adresi',
    value: status.address,
    valueColor: MC.text,
  });

  drawStatItem(ctx, {
    x: innerX + col1W + col2W + heroGap * 2,
    y: startY + px(9),
    maxWidth: col3W,
    icon: ICONS_16.pickaxe,
    label: 'Java sürümü',
    value: status.java_version || 'Güncel',
    valueColor: MC.text,
  });

  // Panel 2: Sub-servers using the EXACT same drawStatItem component (no redundant % or fake bars)
  const realmY = startY + heroPanelH + gap;
  drawBevelPanel(ctx, pad, realmY, contentW, realmPanelH);

  if (entries.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Alt sunucu verisi bulunamadı.',
      innerX,
      realmY + Math.floor(realmPanelH / 2),
      MC.textSecondary
    );
  } else {
    const realmColGap = px(8);
    const realmColW = Math.floor((contentW - px(18) - realmColGap * (cols - 1)) / cols);

    entries.forEach(([key, count], idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const meta = getRealmMeta(key);

      drawStatItem(ctx, {
        x: innerX + col * (realmColW + realmColGap),
        y: realmY + panelPadY + row * rowStep,
        maxWidth: realmColW,
        icon: meta.icon,
        label: meta.label,
        value: formatInt(count),
        valueColor: MC.text,
      });
    });
  }

  // Optional clean Discord count line directly on #1D1D21 (NO box)
  if (discordStats) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      `Discord: ${formatInt(discordStats.members)} üye · ${formatInt(discordStats.online)} çevrimiçi`,
      pad,
      realmY + realmPanelH + px(6),
      MC.textSecondary
    );
  }

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /satinalimlar — Recent Store Purchases Card
// ============================================================================

function getPurchaseMeta(kind: string): { icon: Sprite16; color: string } {
  switch (kind) {
    case 'rank':
      return { icon: ICONS_16.crown, color: MC.gold };
    case 'key':
      return { icon: ICONS_16.key, color: MC.text };
    case 'shard':
      return { icon: ICONS_16.shard, color: MC.text };
    default:
      return { icon: ICONS_16.emerald, color: MC.text };
  }
}

export async function renderPurchasesCard(
  purchases: TesmpRecentPurchase[],
  filterTitle?: string
): Promise<Buffer> {
  const items = purchases.slice(0, 10);
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Son satın alımlar',
    subtitle: filterTitle ? `Filtre: ${filterTitle}` : undefined,
    brand: 'market.trduels.com',
  });

  const panelPadY = px(8); // 24 px
  const rowH = px(20); // 60 px (fits 48px icon & 24px text comfortably)
  const rowGap = px(4); // 12 px
  const panelH =
    items.length > 0
      ? panelPadY * 2 + items.length * rowH + (items.length - 1) * rowGap
      : px(36);
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  const heads = await Promise.all(
    items.map((item) => loadRemoteImage(getPlayerHeadUrl(item.player, 64), 5_000))
  );

  drawHeader(ctx, WIDTH, {
    title: 'Son satın alımlar',
    subtitle: filterTitle ? `Filtre: ${filterTitle}` : undefined,
    brand: 'market.trduels.com',
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Henüz satın alım kaydı bulunamadı.',
      pad + px(9),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const headX = pad + px(9);
  const playerX = headX + px(16) + px(6); // 48 + 18
  const productIconX = pad + px(134);
  const productTextX = productIconX + px(16) + px(5);
  const timeX = pad + contentW - px(9);

  items.forEach((purchase, idx) => {
    const ry = startY + panelPadY + idx * (rowH + rowGap);
    const midY = ry + Math.floor(rowH / 2);
    const meta = getPurchaseMeta(purchase.kind);

    // 48x48 crisp pixelated player head directly on panel
    const head = heads[idx];
    const headSize = px(14); // 42 px (exact integer multiple of U)
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, headX, Math.round(midY - headSize / 2), headSize, headSize);
    }

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      truncateText(ctx, purchase.player, productIconX - playerX - px(6)),
      playerX,
      midY,
      MC.text
    );

    // 16x16 product icon scaled to 48x48 (3x)
    drawSprite16(ctx, meta.icon, productIconX, Math.round(midY - px(8)), U);

    const timeText = formatRelativeTr(purchase.at);
    setMcFont(ctx, FONT_SIZE.label, 400);
    const timeW = Math.ceil(ctx.measureText(timeText).width);
    drawMcText(ctx, timeText, timeX, midY, MC.textSecondary, 'right');

    const maxProdW = timeX - timeW - px(6) - productTextX;
    drawMcText(
      ctx,
      truncateText(ctx, purchase.product, Math.max(px(30), maxProdW)),
      productTextX,
      midY,
      meta.color
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /market — Featured Store Products Card
// ============================================================================

export async function renderMarketCard(items: TesmpMarketItem[]): Promise<Buffer> {
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'TeSMP mağaza',
    brand: 'market.trduels.com',
  });

  const cols = 2;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const panelPadY = px(10); // 30 px
  const cellH = px(44); // 132 px
  const rowGap = px(10); // 30 px
  const panelH =
    items.length > 0
      ? panelPadY * 2 + rows * cellH + (rows - 1) * rowGap
      : px(36);
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  const images = await Promise.all(
    items.map((item) => loadRemoteImage(item.image, 6_000))
  );

  drawHeader(ctx, WIDTH, {
    title: 'TeSMP mağaza',
    brand: 'market.trduels.com',
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Mağaza ürünleri şu anda alınamadı.',
      pad + px(9),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const innerPadX = px(10);
  const colGap = px(10);
  const colW = Math.floor((contentW - innerPadX * 2 - colGap) / cols);
  const imgSize = px(32); // 96 px

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = pad + innerPadX + col * (colW + colGap);
    const cy = startY + panelPadY + row * (cellH + rowGap);

    const img = images[idx];
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, cx, cy + px(6), imgSize, imgSize);
    } else {
      drawSprite16(ctx, ICONS_16.crown, cx + px(8), cy + px(14), U);
    }

    const textX = cx + imgSize + px(8);
    const textMaxW = colW - imgSize - px(8);

    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      truncateText(ctx, item.section, textMaxW),
      textX,
      cy,
      MC.textSecondary
    );

    setMcFont(ctx, FONT_SIZE.label, 700);
    drawMcText(
      ctx,
      truncateText(ctx, item.name, textMaxW),
      textX,
      cy + FONT_SIZE.label + px(2),
      MC.text
    );

    setMcFont(ctx, FONT_SIZE.value, 700);
    const priceStr = `${formatTry(item.price)}${item.from ? '+' : ''}`;
    drawMcText(
      ctx,
      priceStr,
      textX,
      cy + FONT_SIZE.label * 2 + px(6),
      MC.gold
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 5. /guncellemeler — Changelog & Blog Card
// ============================================================================

export function renderPostsCard(
  posts: TesmpPostSummary[],
  category: 'guncelleme' | 'blog'
): Buffer {
  const isUpdates = category === 'guncelleme';
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;
  const innerPadX = px(10); // 30 px
  const innerW = contentW - innerPadX * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: isUpdates ? 'Son güncellemeler' : 'Blog ve rehberler',
  });

  const lineH = FONT_SIZE.label + px(3); // 33 px
  const postGap = px(12); // 36 px
  const prepared = posts.map((post) => {
    setMcFont(probe, FONT_SIZE.label, 400);
    const summaryLines = wrapText(probe, post.summary, innerW, 3);
    const height =
      FONT_SIZE.value +
      px(3) +
      FONT_SIZE.label +
      px(4) +
      summaryLines.length * lineH;
    return { post, summaryLines, height };
  });

  const panelPadY = px(10);
  const panelH =
    prepared.length > 0
      ? panelPadY * 2 +
        prepared.reduce((sum, item) => sum + item.height, 0) +
        (prepared.length - 1) * postGap
      : px(36);
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: isUpdates ? 'Son güncellemeler' : 'Blog ve rehberler',
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  prepared.forEach(({ post, summaryLines, height }) => {
    ctx.textBaseline = 'top';
    setMcFont(ctx, FONT_SIZE.value, 700);
    drawMcText(
      ctx,
      truncateText(ctx, post.title, innerW),
      pad + innerPadX,
      cursorY,
      MC.text
    );

    const metaY = cursorY + FONT_SIZE.value + px(3);
    setMcFont(ctx, FONT_SIZE.label, 400);
    const dateStr = formatDateTr(post.published_at);
    if (post.version_label) {
      const ver = `v${post.version_label}`;
      drawMcText(ctx, ver, pad + innerPadX, metaY, MC.gold);
      const verW = Math.ceil(ctx.measureText(ver).width);
      drawMcText(
        ctx,
        `  ·  ${dateStr}`,
        pad + innerPadX + verW,
        metaY,
        MC.textSecondary
      );
    } else {
      drawMcText(ctx, dateStr, pad + innerPadX, metaY, MC.textSecondary);
    }

    const bodyStartY = metaY + FONT_SIZE.label + px(4);
    summaryLines.forEach((line, li) => {
      drawMcText(ctx, line, pad + innerPadX, bodyStartY + li * lineH, MC.textSecondary);
    });

    cursorY += height + postGap;
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /kurallar — Rules Card (1-col clean list at 24px+ min font)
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

function toSentenceTitle(raw: string): string {
  const lower = raw.toLocaleLowerCase('tr-TR');
  return lower.charAt(0).toLocaleUpperCase('tr-TR') + lower.slice(1);
}

export function renderRulesCard(page: TesmpPage): Buffer {
  const { intro, rules } = parseRules(page.content);
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;
  const innerPadX = px(10);
  const innerW = contentW - innerPadX * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: page.title || 'Oyun kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
  });

  const lineH = FONT_SIZE.label + px(3); // 33 px
  const ruleGap = px(8); // 24 px
  const prepared = rules.map((rule) => {
    setMcFont(probe, FONT_SIZE.label, 400);
    const bodyLines = wrapText(probe, rule.body, innerW, 3);
    const height = FONT_SIZE.label + px(2) + bodyLines.length * lineH;
    return { rule, bodyLines, height };
  });

  const panelPadY = px(10);
  const panelH =
    panelPadY * 2 +
    prepared.reduce((sum, item) => sum + item.height, 0) +
    Math.max(0, prepared.length - 1) * ruleGap;
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: page.title || 'Oyun kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  prepared.forEach(({ rule, bodyLines, height }) => {
    setMcFont(ctx, FONT_SIZE.label, 700);
    const numStr = `${rule.number}. `;
    drawMcText(ctx, numStr, pad + innerPadX, cursorY, MC.gold);
    const numW = Math.ceil(ctx.measureText(numStr).width);
    drawMcText(
      ctx,
      toSentenceTitle(rule.title),
      pad + innerPadX + numW,
      cursorY,
      MC.text
    );

    setMcFont(ctx, FONT_SIZE.label, 400);
    bodyLines.forEach((line, li) => {
      drawMcText(
        ctx,
        line,
        pad + innerPadX,
        cursorY + FONT_SIZE.label + px(2) + li * lineH,
        MC.textSecondary
      );
    });

    cursorY += height + ruleGap;
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /modlar — Banned & Allowed Mods Card (Two top-level beveled panels)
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
      current = {
        heading: mode === 'banned' ? 'Yasaklı' : 'İzin verilen',
        bullets: [],
      };
      if (mode === 'banned') banned.push(current);
      else allowed.push(current);
    }

    current.bullets.push(clean.startsWith('- ') ? clean.slice(2).trim() : clean);
  }

  return { banned, allowed };
}

export function renderModsCard(post: TesmpPostDetail): Buffer {
  const { banned, allowed } = parseModsMarkdown(post.body);
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const gap = px(8); // 24 px
  const contentW = WIDTH - pad * 2;
  const innerPadX = px(10);
  const innerW = contentW - innerPadX * 2;
  const lineH = FONT_SIZE.label + px(3); // 33 px

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Mod kuralları',
  });

  const measurePanel = (blocks: ModSectionBlock[]) => {
    let h = px(10) + FONT_SIZE.value + px(8); // top pad + panel heading + gap
    setMcFont(probe, FONT_SIZE.label, 400);
    const measured = blocks.map((block) => {
      h += FONT_SIZE.label + px(3); // subheading
      const wrappedBullets = block.bullets.map((b) => {
        const lines = wrapText(probe, `- ${b}`, innerW, 3);
        h += lines.length * lineH + px(2);
        return lines;
      });
      h += px(6);
      return { heading: block.heading, wrappedBullets };
    });
    return { height: h + px(6), measured };
  };

  const bannedPanel = measurePanel(banned);
  const allowedPanel = measurePanel(allowed);
  const HEIGHT = startY + bannedPanel.height + gap + allowedPanel.height + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Mod kuralları',
  });

  const drawModsPanel = (
    y: number,
    height: number,
    heading: string,
    headingColor: string,
    blocks: Array<{ heading: string; wrappedBullets: string[][] }>
  ): void => {
    drawBevelPanel(ctx, pad, y, contentW, height);
    ctx.textBaseline = 'top';

    let cy = y + px(10);
    setMcFont(ctx, FONT_SIZE.value, 700);
    drawMcText(ctx, heading, pad + innerPadX, cy, headingColor);
    cy += FONT_SIZE.value + px(8);

    for (const block of blocks) {
      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(ctx, block.heading, pad + innerPadX, cy, MC.text);
      cy += FONT_SIZE.label + px(3);

      setMcFont(ctx, FONT_SIZE.label, 400);
      for (const bulletLines of block.wrappedBullets) {
        bulletLines.forEach((line, li) => {
          drawMcText(
            ctx,
            line,
            pad + innerPadX,
            cy + li * lineH,
            MC.textSecondary
          );
        });
        cy += bulletLines.length * lineH + px(2);
      }
      cy += px(6);
    }
  };

  drawModsPanel(
    startY,
    bannedPanel.height,
    'Yasaklı modlar',
    MC.red,
    bannedPanel.measured
  );

  drawModsPanel(
    startY + bannedPanel.height + gap,
    allowedPanel.height,
    'İzin verilen modlar',
    MC.green,
    allowedPanel.measured
  );

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 8. /oyunkomutlari — In-Game Commands Reference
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
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;
  const innerPadX = px(10);
  const innerW = contentW - innerPadX * 2;
  const lineH = FONT_SIZE.label + px(3); // 33 px
  const rowGap = px(7); // 21 px

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const cleanTitle = toSentenceTitle(options.title);
  const startY = drawHeader(probe, WIDTH, {
    title: cleanTitle,
    subtitle: options.subtitle,
  });

  const prepared = options.entries.slice(0, 14).map((entry) => {
    const { cmd, desc } = splitCommandLine(entry.line);
    setMcFont(probe, FONT_SIZE.label, 400);
    const descLines = wrapText(probe, desc, innerW, 2);
    const height = cmd
      ? FONT_SIZE.label + px(2) + descLines.length * lineH
      : descLines.length * lineH;
    return { cmd, descLines, height };
  });

  const panelPadY = px(10);
  const panelH =
    prepared.length > 0
      ? panelPadY * 2 +
        prepared.reduce((a, b) => a + b.height, 0) +
        (prepared.length - 1) * rowGap
      : px(36);
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: cleanTitle,
    subtitle: options.subtitle,
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  prepared.forEach((item) => {
    if (item.cmd) {
      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(
        ctx,
        truncateText(ctx, item.cmd, innerW),
        pad + innerPadX,
        cursorY,
        MC.gold
      );
      setMcFont(ctx, FONT_SIZE.label, 400);
      item.descLines.forEach((l, li) => {
        drawMcText(
          ctx,
          l,
          pad + innerPadX,
          cursorY + FONT_SIZE.label + px(2) + li * lineH,
          MC.text
        );
      });
    } else {
      setMcFont(ctx, FONT_SIZE.label, 400);
      item.descLines.forEach((l, li) => {
        drawMcText(
          ctx,
          l,
          pad + innerPadX,
          cursorY + li * lineH,
          MC.textSecondary
        );
      });
    }

    cursorY += item.height + rowGap;
  });

  return canvas.toBuffer('image/png');
}

export function renderCommandsOverviewCard(sections: CommandSection[]): Buffer {
  const WIDTH = CARD_WIDTH; // 1080 px
  const pad = px(10); // 30 px
  const contentW = WIDTH - pad * 2;
  const innerPadX = px(10);
  const cols = 2;
  const colGap = px(10);
  const colW = Math.floor((contentW - innerPadX * 2 - colGap) / cols);
  const lineH = FONT_SIZE.label + px(3); // 33 px

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Oyun içi komutlar',
    subtitle: 'Detay için kategori seç veya kelime ara.',
  });

  const prepared = sections.map((section) => {
    const cmdOnly = section.lines
      .map((l) => splitCommandLine(l).cmd)
      .filter((c): c is string => Boolean(c));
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
    setMcFont(probe, FONT_SIZE.label, 400);
    const previewLines = wrapText(probe, cleanCommands.join(', '), colW, 3).map(
      (line) => line.replace(/,\s*$/, '')
    );
    return {
      title: toSentenceTitle(section.title),
      previewLines,
      height: FONT_SIZE.label + px(3) + previewLines.length * lineH,
    };
  });

  const rows = Math.max(1, Math.ceil(prepared.length / cols));
  const rowGap = px(10);
  const rowHeights: number[] = [];
  for (let r = 0; r < rows; r++) {
    const left = prepared[r * 2];
    const right = prepared[r * 2 + 1];
    rowHeights.push(Math.max(left?.height ?? 0, right?.height ?? 0));
  }

  const panelPadY = px(10);
  const panelH =
    panelPadY * 2 +
    rowHeights.reduce((a, b) => a + b, 0) +
    Math.max(0, rows - 1) * rowGap;
  const HEIGHT = startY + panelH + pad;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Oyun içi komutlar',
    subtitle: 'Detay için kategori seç veya kelime ara.',
  });

  drawBevelPanel(ctx, pad, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const item = prepared[r * cols + c];
      if (!item) continue;
      const cx = pad + innerPadX + c * (colW + colGap);

      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(ctx, truncateText(ctx, item.title, colW), cx, cursorY, MC.gold);

      setMcFont(ctx, FONT_SIZE.label, 400);
      item.previewLines.forEach((line, li) => {
        drawMcText(
          ctx,
          line,
          cx,
          cursorY + FONT_SIZE.label + px(3) + li * lineH,
          MC.textSecondary
        );
      });
    }
    cursorY += rowHeights[r] + rowGap;
  }

  return canvas.toBuffer('image/png');
}

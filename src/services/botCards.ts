import {
  CARD_WIDTH,
  FONT_SIZE,
  ICONS_16,
  MC,
  createMcCanvas,
  drawBackground,
  drawBevelPanel,
  drawHeader,
  drawInventorySlot,
  drawMcText,
  drawSlotWithIcon,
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

function drawSlotStat(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  options: {
    x: number;
    y: number;
    maxWidth: number;
    icon: Sprite16;
    label: string;
    value: string;
    valueColor?: string;
    hero?: boolean;
  }
): void {
  const {
    x,
    y,
    maxWidth,
    icon,
    label,
    value,
    valueColor = MC.text,
    hero = false,
  } = options;

  const slotSize = px(16); // 64 px
  drawSlotWithIcon(ctx, icon, x, y, slotSize, 3);

  const textX = x + slotSize + 16;
  const textMaxW = Math.max(80, maxWidth - slotSize - 16);

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  drawMcText(
    ctx,
    truncateText(ctx, label, textMaxW),
    textX,
    y + 2,
    MC.textSecondary,
    'left',
    2
  );

  const valFontSize = hero ? FONT_SIZE.hero : FONT_SIZE.value;
  setMcFont(ctx, valFontSize, 700);
  let valStr = value;
  if (ctx.measureText(valStr).width > textMaxW && hero) {
    setMcFont(ctx, FONT_SIZE.value, 700);
  }
  valStr = truncateText(ctx, valStr, textMaxW);
  drawMcText(
    ctx,
    valStr,
    textX,
    y + (hero ? 24 : 30),
    valueColor,
    'left',
    hero ? 4 : 3
  );
}

// ============================================================================
// 1. /ping — Latency Card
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
  const gap = px(6); // 24 px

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
    statusColor = MC.textSecondary;
  } else if (effective > 80) {
    bars = 4;
    statusText = 'Bağlantı iyi';
    statusColor = MC.green;
  }

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Bot gecikmesi',
    subtitle: statusText,
  });

  const panelH = px(30); // 120 px
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Bot gecikmesi',
    subtitle: statusText,
    subtitleColor: statusColor,
  });

  const contentW = WIDTH - gap * 2;
  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  const innerX = gap + px(7);
  const innerY = startY + px(7);
  const colGap = px(6);
  const colW = Math.floor((contentW - px(14) - colGap) / 2);

  drawSlotStat(ctx, {
    x: innerX,
    y: innerY,
    maxWidth: colW,
    icon: buildSignalSprite(bars, statusColor),
    label: 'Bot gecikmesi',
    value: `${formatInt(botLatencyMs)} ms`,
    valueColor: statusColor,
    hero: true,
  });

  drawSlotStat(ctx, {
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
// 2. /sunucu — Server Status Card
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Sunucu durumu',
    subtitle: status.live ? 'Çevrimiçi' : 'Çevrimdışı',
  });

  const heroPanelH = px(30); // 120 px
  const cols = 3;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const rowH = px(16); // 64 px
  const rowGap = px(6); // 24 px
  const panelPadY = px(7); // 28 px
  const realmPanelH =
    entries.length > 0
      ? panelPadY * 2 + rows * rowH + (rows - 1) * rowGap
      : px(24);

  const footerSpace = discordStats ? gap + FONT_SIZE.label : 0;
  const HEIGHT = startY + heroPanelH + gap + realmPanelH + footerSpace + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'Sunucu durumu',
    subtitle: status.live ? 'Çevrimiçi' : 'Çevrimdışı',
    subtitleColor: status.live ? MC.green : MC.red,
  });

  // Panel 1: Summary
  drawBevelPanel(ctx, gap, startY, contentW, heroPanelH);

  const innerX = gap + px(6);
  const innerY = startY + px(7);
  const hGap = px(5);
  const col1W = px(74); // 296 px
  const col2W = px(102); // 408 px
  const col3W = contentW - px(12) - col1W - col2W - hGap * 2;

  drawSlotStat(ctx, {
    x: innerX,
    y: innerY,
    maxWidth: col1W,
    icon: ICONS_16.creeper,
    label: 'Aktif oyuncu',
    value: formatInt(status.online),
    valueColor: MC.text,
    hero: true,
  });

  drawSlotStat(ctx, {
    x: innerX + col1W + hGap,
    y: innerY,
    maxWidth: col2W,
    icon: ICONS_16.emerald,
    label: 'Sunucu adresi',
    value: status.address,
    valueColor: MC.text,
  });

  drawSlotStat(ctx, {
    x: innerX + col1W + col2W + hGap * 2,
    y: innerY,
    maxWidth: col3W,
    icon: ICONS_16.pickaxe,
    label: 'Java sürümü',
    value: status.java_version || 'Güncel',
    valueColor: MC.text,
  });

  // Panel 2: Realms
  const realmY = startY + heroPanelH + gap;
  drawBevelPanel(ctx, gap, realmY, contentW, realmPanelH);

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
    const rGap = px(5);
    const rColW = Math.floor((contentW - px(12) - rGap * (cols - 1)) / cols);

    entries.forEach(([key, count], idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const meta = getRealmMeta(key);

      drawSlotStat(ctx, {
        x: innerX + col * (rColW + rGap),
        y: realmY + panelPadY + row * (rowH + rowGap),
        maxWidth: rColW,
        icon: meta.icon,
        label: meta.label,
        value: formatInt(count),
        valueColor: MC.text,
      });
    });
  }

  if (discordStats) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      `Discord: ${formatInt(discordStats.members)} üye · ${formatInt(discordStats.online)} çevrimiçi`,
      gap,
      realmY + realmPanelH + gap,
      MC.textSecondary
    );
  }

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /satinalimlar — Recent Store Purchases Card
// ============================================================================

function getPurchaseMeta(kind: string): { icon: Sprite16; isRank: boolean } {
  switch (kind) {
    case 'rank':
      return { icon: ICONS_16.crown, isRank: true };
    case 'key':
      return { icon: ICONS_16.key, isRank: false };
    case 'shard':
      return { icon: ICONS_16.shard, isRank: false };
    default:
      return { icon: ICONS_16.emerald, isRank: false };
  }
}

export async function renderPurchasesCard(
  purchases: TesmpRecentPurchase[],
  filterTitle?: string
): Promise<Buffer> {
  const items = purchases.slice(0, 10);
  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Son satın alımlar',
    subtitle: filterTitle ? `Filtre: ${filterTitle}` : undefined,
    brand: 'market.trduels.com',
  });

  const panelPadY = px(6); // 24 px
  const slotSize = px(12); // 48 px
  const rowGap = px(3); // 12 px
  const panelH =
    items.length > 0
      ? panelPadY * 2 + items.length * slotSize + (items.length - 1) * rowGap
      : px(24);
  const HEIGHT = startY + panelH + gap;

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

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Henüz satın alım kaydı bulunamadı.',
      gap + px(6),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const headSlotX = gap + px(6);
  const playerX = headSlotX + slotSize + 16;
  const prodSlotX = gap + px(98);
  const prodTextX = prodSlotX + slotSize + 14;
  const timeX = gap + contentW - px(6);

  items.forEach((purchase, idx) => {
    const ry = startY + panelPadY + idx * (slotSize + rowGap);
    const midY = ry + Math.floor(slotSize / 2);
    const meta = getPurchaseMeta(purchase.kind);

    // Player head inside recessed inventory slot
    drawInventorySlot(ctx, headSlotX, ry, slotSize);
    const head = heads[idx];
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, headSlotX + 8, ry + 8, 32, 32);
    }

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      truncateText(ctx, purchase.player, prodSlotX - playerX - 16),
      playerX,
      midY + 1,
      MC.text
    );

    // Product icon inside recessed inventory slot
    drawSlotWithIcon(ctx, meta.icon, prodSlotX, ry, slotSize, 2);

    const timeStr = formatRelativeTr(purchase.at);
    setMcFont(ctx, FONT_SIZE.label, 400);
    const timeW = Math.ceil(ctx.measureText(timeStr).width);
    drawMcText(ctx, timeStr, timeX, midY + 1, MC.textSecondary, 'right');

    const maxProdW = timeX - timeW - 16 - prodTextX;
    drawMcText(
      ctx,
      truncateText(ctx, purchase.product, Math.max(100, maxProdW)),
      prodTextX,
      midY + 1,
      meta.isRank ? MC.gold : MC.text
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /market — Featured Store Products Card
// ============================================================================

export async function renderMarketCard(items: TesmpMarketItem[]): Promise<Buffer> {
  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'TeSMP mağaza',
    brand: 'market.trduels.com',
  });

  const cols = 2;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const panelPadY = px(7);
  const cellH = px(26); // 104 px
  const rowGap = px(7); // 28 px
  const panelH =
    items.length > 0
      ? panelPadY * 2 + rows * cellH + (rows - 1) * rowGap
      : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  const images = await Promise.all(
    items.map((item) => loadRemoteImage(item.image, 6_000))
  );

  drawHeader(ctx, WIDTH, {
    title: 'TeSMP mağaza',
    brand: 'market.trduels.com',
  });

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Mağaza ürünleri şu anda alınamadı.',
      gap + px(6),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const innerPadX = px(7);
  const colGap = px(7);
  const colW = Math.floor((contentW - innerPadX * 2 - colGap) / cols);
  const slotSize = px(24); // 96 px

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = gap + innerPadX + col * (colW + colGap);
    const cy = startY + panelPadY + row * (cellH + rowGap);

    drawInventorySlot(ctx, cx, cy + 4, slotSize);
    const img = images[idx];
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, cx + 8, cy + 12, slotSize - 16, slotSize - 16);
    }

    const textX = cx + slotSize + 18;
    const textMaxW = colW - slotSize - 18;

    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'top';
    drawMcText(
      ctx,
      truncateText(ctx, item.section, textMaxW),
      textX,
      cy + 4,
      MC.textSecondary
    );

    setMcFont(ctx, FONT_SIZE.label, 700);
    drawMcText(
      ctx,
      truncateText(ctx, item.name, textMaxW),
      textX,
      cy + 30,
      MC.text
    );

    setMcFont(ctx, FONT_SIZE.value, 700);
    const priceStr = `${formatTry(item.price)}${item.from ? '+' : ''}`;
    drawMcText(ctx, priceStr, textX, cy + 62, MC.text, 'left', 3);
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;
  const innerPadX = px(7);
  const innerW = contentW - innerPadX * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: isUpdates ? 'Son güncellemeler' : 'Blog ve rehberler',
  });

  const lineH = FONT_SIZE.label + 8; // 28 px
  const postGap = px(7); // 28 px
  const prepared = posts.map((post) => {
    setMcFont(probe, FONT_SIZE.label, 400);
    const summaryLines = wrapText(probe, post.summary, innerW, 3);
    const height =
      FONT_SIZE.value + 8 + FONT_SIZE.label + 10 + summaryLines.length * lineH;
    return { post, summaryLines, height };
  });

  const panelPadY = px(7);
  const panelH =
    prepared.length > 0
      ? panelPadY * 2 +
        prepared.reduce((sum, item) => sum + item.height, 0) +
        (prepared.length - 1) * postGap
      : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: isUpdates ? 'Son güncellemeler' : 'Blog ve rehberler',
  });

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  prepared.forEach(({ post, summaryLines, height }) => {
    ctx.textBaseline = 'top';
    setMcFont(ctx, FONT_SIZE.value, 700);
    drawMcText(
      ctx,
      truncateText(ctx, post.title, innerW),
      gap + innerPadX,
      cursorY,
      MC.text,
      'left',
      3
    );

    const metaY = cursorY + FONT_SIZE.value + 8;
    setMcFont(ctx, FONT_SIZE.label, 400);
    const dateStr = formatDateTr(post.published_at);
    const metaStr = post.version_label
      ? `v${post.version_label}  ·  ${dateStr}`
      : dateStr;
    drawMcText(ctx, metaStr, gap + innerPadX, metaY, MC.textSecondary);

    const bodyY = metaY + FONT_SIZE.label + 10;
    summaryLines.forEach((line, li) => {
      drawMcText(ctx, line, gap + innerPadX, bodyY + li * lineH, MC.textSecondary);
    });

    cursorY += height + postGap;
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /kurallar — Rules Card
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;
  const innerPadX = px(7);
  const innerW = contentW - innerPadX * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: page.title || 'Oyun kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
  });

  const lineH = FONT_SIZE.label + 8; // 28 px
  const ruleGap = px(5); // 20 px
  const prepared = rules.map((rule) => {
    setMcFont(probe, FONT_SIZE.label, 400);
    const bodyLines = wrapText(probe, rule.body, innerW, 3);
    const height = FONT_SIZE.label + 6 + bodyLines.length * lineH;
    return { rule, bodyLines, height };
  });

  const panelPadY = px(7);
  const panelH =
    panelPadY * 2 +
    prepared.reduce((sum, item) => sum + item.height, 0) +
    Math.max(0, prepared.length - 1) * ruleGap;
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: page.title || 'Oyun kuralları',
    subtitle: intro || 'Oyuna girerek bu kuralları kabul etmiş sayılırsın.',
  });

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  prepared.forEach(({ rule, bodyLines, height }) => {
    setMcFont(ctx, FONT_SIZE.label, 700);
    drawMcText(
      ctx,
      `${rule.number}. ${toSentenceTitle(rule.title)}`,
      gap + innerPadX,
      cursorY,
      MC.text
    );

    setMcFont(ctx, FONT_SIZE.label, 400);
    bodyLines.forEach((line, li) => {
      drawMcText(
        ctx,
        line,
        gap + innerPadX,
        cursorY + FONT_SIZE.label + 6 + li * lineH,
        MC.textSecondary
      );
    });

    cursorY += height + ruleGap;
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /modlar — Banned & Allowed Mods Card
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;
  const innerPadX = px(7);
  const innerW = contentW - innerPadX * 2;
  const lineH = FONT_SIZE.label + 8; // 28 px

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, { title: 'Mod kuralları' });

  const measurePanel = (blocks: ModSectionBlock[]) => {
    let h = px(7) + FONT_SIZE.value + 16;
    setMcFont(probe, FONT_SIZE.label, 400);
    const measured = blocks.map((block) => {
      h += FONT_SIZE.label + 8;
      const wrappedBullets = block.bullets.map((b) => {
        const lines = wrapText(probe, `- ${b}`, innerW, 3);
        h += lines.length * lineH + 4;
        return lines;
      });
      h += 14;
      return { heading: block.heading, wrappedBullets };
    });
    return { height: h + px(4), measured };
  };

  const bannedPanel = measurePanel(banned);
  const allowedPanel = measurePanel(allowed);
  const HEIGHT = startY + bannedPanel.height + gap + allowedPanel.height + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);
  drawHeader(ctx, WIDTH, { title: 'Mod kuralları' });

  const drawModsPanel = (
    y: number,
    height: number,
    heading: string,
    headingColor: string,
    blocks: Array<{ heading: string; wrappedBullets: string[][] }>
  ): void => {
    drawBevelPanel(ctx, gap, y, contentW, height);
    ctx.textBaseline = 'top';

    let cy = y + px(7);
    setMcFont(ctx, FONT_SIZE.value, 700);
    drawMcText(ctx, heading, gap + innerPadX, cy, headingColor, 'left', 3);
    cy += FONT_SIZE.value + 16;

    for (const block of blocks) {
      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(ctx, block.heading, gap + innerPadX, cy, MC.text);
      cy += FONT_SIZE.label + 8;

      setMcFont(ctx, FONT_SIZE.label, 400);
      for (const bulletLines of block.wrappedBullets) {
        bulletLines.forEach((line, li) => {
          drawMcText(
            ctx,
            line,
            gap + innerPadX,
            cy + li * lineH,
            MC.textSecondary
          );
        });
        cy += bulletLines.length * lineH + 4;
      }
      cy += 14;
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;
  const innerPadX = px(7);
  const innerW = contentW - innerPadX * 2;
  const lineH = FONT_SIZE.label + 8; // 28 px
  const rowGap = px(5); // 20 px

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
      ? FONT_SIZE.label + 6 + descLines.length * lineH
      : descLines.length * lineH;
    return { cmd, descLines, height };
  });

  const panelPadY = px(7);
  const panelH =
    prepared.length > 0
      ? panelPadY * 2 +
        prepared.reduce((a, b) => a + b.height, 0) +
        (prepared.length - 1) * rowGap
      : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);
  drawHeader(ctx, WIDTH, { title: cleanTitle, subtitle: options.subtitle });
  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  prepared.forEach((item) => {
    if (item.cmd) {
      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(
        ctx,
        truncateText(ctx, item.cmd, innerW),
        gap + innerPadX,
        cursorY,
        MC.text
      );
      setMcFont(ctx, FONT_SIZE.label, 400);
      item.descLines.forEach((l, li) => {
        drawMcText(
          ctx,
          l,
          gap + innerPadX,
          cursorY + FONT_SIZE.label + 6 + li * lineH,
          MC.textSecondary
        );
      });
    } else {
      setMcFont(ctx, FONT_SIZE.label, 400);
      item.descLines.forEach((l, li) => {
        drawMcText(
          ctx,
          l,
          gap + innerPadX,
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
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;
  const innerPadX = px(7);
  const cols = 2;
  const colGap = px(7);
  const colW = Math.floor((contentW - innerPadX * 2 - colGap) / cols);
  const lineH = FONT_SIZE.label + 8; // 28 px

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
      height: FONT_SIZE.label + 8 + previewLines.length * lineH,
    };
  });

  const rows = Math.max(1, Math.ceil(prepared.length / cols));
  const rowGap = px(7);
  const rowHeights: number[] = [];
  for (let r = 0; r < rows; r++) {
    const left = prepared[r * 2];
    const right = prepared[r * 2 + 1];
    rowHeights.push(Math.max(left?.height ?? 0, right?.height ?? 0));
  }

  const panelPadY = px(7);
  const panelH =
    panelPadY * 2 +
    rowHeights.reduce((a, b) => a + b, 0) +
    Math.max(0, rows - 1) * rowGap;
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);
  drawHeader(ctx, WIDTH, {
    title: 'Oyun içi komutlar',
    subtitle: 'Detay için kategori seç veya kelime ara.',
  });
  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  let cursorY = startY + panelPadY;
  ctx.textBaseline = 'top';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const item = prepared[r * cols + c];
      if (!item) continue;
      const cx = gap + innerPadX + c * (colW + colGap);

      setMcFont(ctx, FONT_SIZE.label, 700);
      drawMcText(ctx, truncateText(ctx, item.title, colW), cx, cursorY, MC.text);

      setMcFont(ctx, FONT_SIZE.label, 400);
      item.previewLines.forEach((line, li) => {
        drawMcText(
          ctx,
          line,
          cx,
          cursorY + FONT_SIZE.label + 8 + li * lineH,
          MC.textSecondary
        );
      });
    }
    cursorY += rowHeights[r] + rowGap;
  }

  return canvas.toBuffer('image/png');
}

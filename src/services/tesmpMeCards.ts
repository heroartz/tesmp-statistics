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
  formatInt,
  formatPlaytime,
  formatRelativeTr,
  loadRemoteImage,
  px,
  setMcFont,
  truncateText,
  type Sprite16,
} from './mcCanvas.js';
import { getPlayerHeadUrl } from './tesmp.js';
import {
  formatCompactMinorMoney,
  formatMinorMoney,
  resolveItemNameTr,
  type LeaderboardId,
  type TesmpMeBounty,
  type TesmpMeEconomyTotal,
  type TesmpMeItemInfo,
  type TesmpMeLeaderEntry,
  type TesmpMeListing,
  type TesmpMeMarketSnapshot,
  type TesmpMeOrder,
  type TesmpMeSummary,
  type TesmpMeTeamResponse,
} from './tesmpMe.js';

function drawSlotMetric(
  ctx: ReturnType<typeof createMcCanvas>['ctx'],
  options: {
    x: number;
    y: number;
    maxWidth: number;
    icon: Sprite16;
    label: string;
    value: string;
    valueColor?: string;
    subline?: string;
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
    subline,
  } = options;

  const slotSize = px(16); // 64 px
  drawSlotWithIcon(ctx, icon, x, y, slotSize, 3);

  const tx = x + slotSize + 16;
  const tw = Math.max(80, maxWidth - slotSize - 16);

  setMcFont(ctx, FONT_SIZE.label, 400);
  ctx.textBaseline = 'top';
  drawMcText(ctx, truncateText(ctx, label, tw), tx, y + 2, MC.textSecondary, 'left', 2);

  setMcFont(ctx, FONT_SIZE.value, 700);
  let val = value;
  if (ctx.measureText(val).width > tw) {
    setMcFont(ctx, px(6), 700);
    val = truncateText(ctx, val, tw);
  }
  drawMcText(ctx, val, tx, y + 30, valueColor, 'left', 3);

  if (subline) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    drawMcText(
      ctx,
      truncateText(ctx, subline, maxWidth),
      x,
      y + slotSize + 10,
      MC.textSecondary,
      'left',
      2
    );
  }
}

// ============================================================================
// 1. /bounty — Active Bounties Card
// ============================================================================

export async function renderBountiesCard(
  bounties: TesmpMeBounty[]
): Promise<Buffer> {
  const sorted = [...bounties].sort((a, b) => b.amount - a.amount);
  const items = sorted.slice(0, 10);
  const totalPool = sorted.reduce((acc, b) => acc + b.amount, 0);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const subtitle =
    sorted.length > 0
      ? `${formatInt(sorted.length)} aktif ödül  ·  Toplam havuz: ${formatCompactMinorMoney(totalPool)}`
      : 'Şu an aktif bounty yok';

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'Aktif bountyler',
    subtitle,
    brand: 'tesmp.me',
  });

  const panelPadY = px(6);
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
    items.map((b) => loadRemoteImage(getPlayerHeadUrl(b.name, 64), 5_000))
  );

  drawHeader(ctx, WIDTH, {
    title: 'Aktif bountyler',
    subtitle,
    brand: 'tesmp.me',
  });

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Şu anda aktif bir bounty bulunmuyor.',
      gap + px(6),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const rankX = gap + px(6);
  const headSlotX = rankX + 46;
  const nameX = headSlotX + slotSize + 16;
  const rightX = gap + contentW - px(6);

  items.forEach((bounty, idx) => {
    const ry = startY + panelPadY + idx * (slotSize + rowGap);
    const midY = ry + Math.floor(slotSize / 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      `#${idx + 1}`,
      rankX,
      midY + 1,
      idx === 0 ? MC.gold : MC.textSecondary
    );

    drawInventorySlot(ctx, headSlotX, ry, slotSize);
    const head = heads[idx];
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, headSlotX + 8, ry + 8, 32, 32);
    }

    const amountStr = formatMinorMoney(bounty.amount);
    setMcFont(ctx, FONT_SIZE.value, 700);
    const amountW = Math.ceil(ctx.measureText(amountStr).width);
    drawMcText(ctx, amountStr, rightX, midY + 1, MC.red, 'right', 3);

    const countStr = `${formatInt(bounty.count)} teklif · ${formatRelativeTr(bounty.since)}`;
    setMcFont(ctx, FONT_SIZE.label, 400);
    const countW = Math.ceil(ctx.measureText(countStr).width);
    const countX = rightX - amountW - 24;
    drawMcText(ctx, countStr, countX, midY + 1, MC.textSecondary, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    const maxNameW = Math.max(120, countX - countW - 20 - nameX);
    drawMcText(
      ctx,
      truncateText(ctx, bounty.name, maxNameW),
      nameX,
      midY + 1,
      MC.text,
      'left',
      2
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 2. /siralama — Leaderboards Card (All 11 Boards)
// ============================================================================

export const LEADERBOARD_META: Record<
  LeaderboardId,
  {
    title: string;
    icon: Sprite16;
    isTeam?: boolean;
    formatValue: (v: number) => string;
  }
> = {
  money: {
    title: 'Para sıralaması',
    icon: ICONS_16.coin,
    formatValue: (v) => formatMinorMoney(v),
  },
  shard: {
    title: 'Shard sıralaması',
    icon: ICONS_16.shard,
    formatValue: (v) => `${formatInt(v)} Shard`,
  },
  bounty: {
    title: 'Bounty sıralaması',
    icon: ICONS_16.skull,
    formatValue: (v) => formatMinorMoney(v),
  },
  teams: {
    title: 'Klan öldürme sıralaması',
    icon: ICONS_16.sword,
    isTeam: true,
    formatValue: (v) => `${formatInt(v)} kill`,
  },
  team_money: {
    title: 'Klan para sıralaması',
    icon: ICONS_16.crown,
    isTeam: true,
    formatValue: (v) => formatMinorMoney(v),
  },
  playtime_seconds: {
    title: 'Oynama süresi sıralaması',
    icon: ICONS_16.clock,
    formatValue: (v) => formatPlaytime(v),
  },
  kills: {
    title: 'Öldürme sıralaması',
    icon: ICONS_16.sword,
    formatValue: (v) => formatInt(v),
  },
  deaths: {
    title: 'Ölüm sıralaması',
    icon: ICONS_16.skull,
    formatValue: (v) => formatInt(v),
  },
  mobs_killed: {
    title: 'Mob öldürme sıralaması',
    icon: ICONS_16.creeper,
    formatValue: (v) => formatInt(v),
  },
  blocks_broken: {
    title: 'Kırılan blok sıralaması',
    icon: ICONS_16.pickaxe,
    formatValue: (v) => formatInt(v),
  },
  blocks_placed: {
    title: 'Koyulan blok sıralaması',
    icon: ICONS_16.grass,
    formatValue: (v) => formatInt(v),
  },
};

export async function renderLeaderboardCard(
  board: LeaderboardId,
  entries: TesmpMeLeaderEntry[]
): Promise<Buffer> {
  const meta = LEADERBOARD_META[board];
  const items = entries.slice(0, 10);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: meta.title,
    subtitle: `İlk ${items.length} kayıt`,
    brand: 'tesmp.me',
  });

  const panelPadY = px(6);
  const slotSize = px(12); // 48 px
  const rowGap = px(3); // 12 px
  const panelH =
    items.length > 0
      ? panelPadY * 2 + items.length * slotSize + (items.length - 1) * rowGap
      : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  const heads = meta.isTeam
    ? items.map(() => null)
    : await Promise.all(
        items.map((e) => loadRemoteImage(getPlayerHeadUrl(e.name, 64), 5_000))
      );

  drawHeader(ctx, WIDTH, {
    title: meta.title,
    subtitle: `İlk ${items.length} kayıt`,
    brand: 'tesmp.me',
  });

  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  if (items.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Bu sıralamada henüz veri bulunmuyor.',
      gap + px(6),
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const rankX = gap + px(6);
  const slotX = rankX + 52;
  const nameX = slotX + slotSize + 16;
  const rightX = gap + contentW - px(6);

  items.forEach((entry, idx) => {
    const ry = startY + panelPadY + idx * (slotSize + rowGap);
    const midY = ry + Math.floor(slotSize / 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      `#${idx + 1}`,
      rankX,
      midY + 1,
      idx === 0 ? MC.gold : MC.textSecondary
    );

    if (meta.isTeam) {
      drawSlotWithIcon(ctx, meta.icon, slotX, ry, slotSize, 2);
    } else {
      drawInventorySlot(ctx, slotX, ry, slotSize);
      const head = heads[idx];
      if (head) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(head, slotX + 8, ry + 8, 32, 32);
      }
    }

    const valStr = meta.formatValue(entry.value);
    setMcFont(ctx, FONT_SIZE.value, 700);
    const valW = Math.ceil(ctx.measureText(valStr).width);
    const valColor =
      board === 'bounty' ? MC.red : MC.text;
    drawMcText(ctx, valStr, rightX, midY + 1, valColor, 'right', 3);

    // Optional subtitle next to name (rank/clan or member count)
    let subLabel = '';
    if (meta.isTeam && entry.members != null) {
      subLabel = `${formatInt(entry.members)} üye`;
    } else if (entry.rank) {
      subLabel = entry.rank;
    } else if (entry.team) {
      subLabel = entry.team;
    }

    setMcFont(ctx, FONT_SIZE.label, 700);
    const maxMainW = Math.max(180, rightX - valW - 24 - nameX);
    const nameStr = truncateText(
      ctx,
      entry.name,
      subLabel ? Math.min(300, maxMainW) : maxMainW
    );
    drawMcText(ctx, nameStr, nameX, midY + 1, MC.text, 'left', 2);

    if (subLabel) {
      const nameW = Math.ceil(ctx.measureText(nameStr).width);
      const tagX = nameX + nameW + 16;
      const tagMaxW = rightX - valW - 24 - tagX;
      if (tagMaxW > 60) {
        setMcFont(ctx, FONT_SIZE.label, 400);
        drawMcText(
          ctx,
          truncateText(ctx, subLabel, tagMaxW),
          tagX,
          midY + 1,
          entry.rank ? MC.gold : MC.textSecondary,
          'left',
          2
        );
      }
    }
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 3. /klan — Team / Clan Card
// ============================================================================

export async function renderTeamCard(
  data: TesmpMeTeamResponse
): Promise<Buffer> {
  const members = [...(data.team?.members ?? [])].sort(
    (a, b) => b.kills - a.kills || b.playtime - a.playtime
  );
  const shownMembers = members.slice(0, 8);

  const totalKills =
    data.standing?.kills ??
    members.reduce((sum, m) => sum + (m.kills ?? 0), 0);
  const memberCount = data.standing?.members ?? members.length;
  const totalMoney = data.standing?.money ?? null;

  const standingParts: string[] = [];
  if (data.standing?.killPlace) {
    standingParts.push(`Kill sıralaması: #${formatInt(data.standing.killPlace)}`);
  }
  if (data.standing?.moneyPlace) {
    standingParts.push(`Para sıralaması: #${formatInt(data.standing.moneyPlace)}`);
  }

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: `Klan: ${data.name}`,
    subtitle:
      standingParts.length > 0
        ? standingParts.join('  ·  ')
        : `${formatInt(memberCount)} üye`,
    brand: 'tesmp.me',
  });

  const summaryPanelH = px(30); // 120 px
  const slotSize = px(12); // 48 px
  const rowGap = px(3); // 12 px
  const panelPadY = px(6);
  const rosterH =
    shownMembers.length > 0
      ? panelPadY * 2 +
        shownMembers.length * slotSize +
        (shownMembers.length - 1) * rowGap
      : px(24);
  const HEIGHT = startY + summaryPanelH + gap + rosterH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  const heads = await Promise.all(
    shownMembers.map((m) => loadRemoteImage(getPlayerHeadUrl(m.name, 64), 5_000))
  );

  drawHeader(ctx, WIDTH, {
    title: `Klan: ${data.name}`,
    subtitle:
      standingParts.length > 0
        ? standingParts.join('  ·  ')
        : `${formatInt(memberCount)} üye`,
    brand: 'tesmp.me',
  });

  // Panel 1: Clan Summary (3 columns)
  drawBevelPanel(ctx, gap, startY, contentW, summaryPanelH);

  const innerX = gap + px(6);
  const innerY = startY + px(7);
  const colGap = px(5);
  const colW = Math.floor((contentW - px(12) - colGap * 2) / 3);

  drawSlotMetric(ctx, {
    x: innerX,
    y: innerY,
    maxWidth: colW,
    icon: ICONS_16.sword,
    label: 'Toplam öldürme',
    value: formatInt(totalKills),
  });

  drawSlotMetric(ctx, {
    x: innerX + colW + colGap,
    y: innerY,
    maxWidth: colW,
    icon: ICONS_16.coin,
    label: 'Takım parası',
    value: totalMoney != null ? formatCompactMinorMoney(totalMoney) : '—',
  });

  drawSlotMetric(ctx, {
    x: innerX + (colW + colGap) * 2,
    y: innerY,
    maxWidth: colW,
    icon: ICONS_16.creeper,
    label: 'Üye sayısı',
    value: formatInt(memberCount),
  });

  // Panel 2: Member Roster
  const rosterY = startY + summaryPanelH + gap;
  drawBevelPanel(ctx, gap, rosterY, contentW, rosterH);

  if (shownMembers.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Klan üye listesi bulunamadı.',
      innerX,
      rosterY + Math.floor(rosterH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  const headX = innerX;
  const nameX = headX + slotSize + 16;
  const rightX = gap + contentW - px(6);

  shownMembers.forEach((member, idx) => {
    const ry = rosterY + panelPadY + idx * (slotSize + rowGap);
    const midY = ry + Math.floor(slotSize / 2);

    drawInventorySlot(ctx, headX, ry, slotSize);
    const head = heads[idx];
    if (head) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, headX + 8, ry + 8, 32, 32);
    }

    const playtimeStr = formatPlaytime(member.playtime);
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(ctx, playtimeStr, rightX, midY + 1, MC.textSecondary, 'right', 2);

    const killsStr = `${formatInt(member.kills)} kill`;
    setMcFont(ctx, FONT_SIZE.label, 700);
    const killsX = rightX - 196;
    const killsW = Math.ceil(ctx.measureText(killsStr).width);
    drawMcText(ctx, killsStr, killsX, midY + 1, MC.text, 'right', 2);

    const maxNameW = Math.max(140, killsX - killsW - 24 - nameX);
    drawMcText(
      ctx,
      truncateText(ctx, member.name, maxNameW),
      nameX,
      midY + 1,
      MC.text,
      'left',
      2
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 4. /ekonomi — Server Economy Dashboard Card
// ============================================================================

export function renderEconomyCard(
  totals: TesmpMeEconomyTotal[],
  summary: TesmpMeSummary,
  market: TesmpMeMarketSnapshot,
  byId: Map<string, TesmpMeItemInfo>
): Buffer {
  const latest = totals[totals.length - 1];
  const auctionVol = summary.volume.find((v) => v.kind === 'auction');
  const orderVol = summary.volume.find((v) => v.kind === 'order');
  const popular = summary.popular.slice(0, 6);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const subtitle = latest
    ? `${formatInt(latest.holders)} hesap  ·  ${formatInt(market.listings.length)} ihale  ·  ${formatInt(market.orders.length)} sipariş`
    : `${formatInt(market.listings.length)} ihale  ·  ${formatInt(market.orders.length)} sipariş`;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: 'TeSMP ekonomisi',
    subtitle,
    brand: 'tesmp.me',
  });

  // Panel 1: 2x2 Economy Totals
  const p1PadY = px(6);
  const p1RowH = px(16); // 64 px
  const p1RowGap = px(6);
  const p1H = p1PadY * 2 + p1RowH * 2 + p1RowGap;

  // Panel 2: Top 6 Popular Traded Items (2x3 or 1-col list)
  const p2HeaderH = FONT_SIZE.label + 16;
  const p2RowH = FONT_SIZE.label + 14; // 34 px
  const p2H =
    px(6) * 2 + p2HeaderH + popular.length * p2RowH;

  const HEIGHT = startY + p1H + gap + p2H + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: 'TeSMP ekonomisi',
    subtitle,
    brand: 'tesmp.me',
  });

  // Panel 1: Economy Metrics (2x2)
  drawBevelPanel(ctx, gap, startY, contentW, p1H);

  const innerX = gap + px(6);
  const colGap = px(6);
  const colW = Math.floor((contentW - px(12) - colGap) / 2);

  const ecoStats = [
    {
      icon: ICONS_16.coin,
      label: 'Dolaşımdaki para',
      value: latest ? formatCompactMinorMoney(latest.money) : '—',
    },
    {
      icon: ICONS_16.shard,
      label: 'Toplam shard',
      value: latest ? formatInt(latest.shard) : '—',
    },
    {
      icon: ICONS_16.emerald,
      label: 'İhale işlem hacmi',
      value: auctionVol
        ? `${formatCompactMinorMoney(auctionVol.money)} (${formatInt(auctionVol.count)})`
        : '—',
    },
    {
      icon: ICONS_16.book,
      label: 'Sipariş işlem hacmi',
      value: orderVol
        ? `${formatCompactMinorMoney(orderVol.money)} (${formatInt(orderVol.count)})`
        : '—',
    },
  ];

  ecoStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    drawSlotMetric(ctx, {
      x: innerX + col * (colW + colGap),
      y: startY + p1PadY + row * (p1RowH + p1RowGap),
      maxWidth: colW,
      icon: stat.icon,
      label: stat.label,
      value: stat.value,
    });
  });

  // Panel 2: En çok işlem gören eşyalar
  const p2Y = startY + p1H + gap;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  setMcFont(ctx, FONT_SIZE.label, 700);
  ctx.textBaseline = 'top';
  drawMcText(
    ctx,
    'En çok işlem gören eşyalar',
    innerX,
    p2Y + px(6),
    MC.textSecondary,
    'left',
    2
  );

  const rightX = gap + contentW - px(6);
  popular.forEach((item, idx) => {
    const ry = p2Y + px(6) + p2HeaderH + idx * p2RowH;
    const nameTr = resolveItemNameTr(byId, item.key || item.item);

    setMcFont(ctx, FONT_SIZE.label, 700);
    const volStr = formatCompactMinorMoney(item.money);
    drawMcText(ctx, volStr, rightX, ry, MC.text, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 400);
    const amtStr = `${formatInt(item.amount)} adet`;
    const amtX = rightX - 156;
    const amtW = Math.ceil(ctx.measureText(amtStr).width);
    drawMcText(ctx, amtStr, amtX, ry, MC.textSecondary, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    const numStr = `${idx + 1}. `;
    drawMcText(ctx, numStr, innerX, ry, idx === 0 ? MC.gold : MC.textSecondary);
    const numW = Math.ceil(ctx.measureText(numStr).width);
    const maxNameW = Math.max(160, amtX - amtW - 20 - (innerX + numW));
    drawMcText(
      ctx,
      truncateText(ctx, nameTr, maxNameW),
      innerX + numW,
      ry,
      MC.text
    );
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 5. /ihale — Live Auction House Listings Card
// ============================================================================

export function renderAuctionsCard(options: {
  listings: TesmpMeListing[];
  byId: Map<string, TesmpMeItemInfo>;
  query?: string;
  sortLabel: string;
  totalMatched: number;
}): Buffer {
  const { listings, byId, query, sortLabel, totalMatched } = options;
  const shown = listings.slice(0, 10);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const title = query ? `İhale: ${query}` : 'Canlı ihale evi';
  const subtitle = `${formatInt(totalMatched)} ilan  ·  Sıralama: ${sortLabel}`;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title,
    subtitle,
    brand: 'tesmp.me',
  });

  const panelPadY = px(6);
  const rowH = FONT_SIZE.label + 20; // 40 px
  const panelH =
    shown.length > 0 ? panelPadY * 2 + shown.length * rowH : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);
  drawHeader(ctx, WIDTH, { title, subtitle, brand: 'tesmp.me' });
  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  const innerX = gap + px(6);
  const rightX = gap + contentW - px(6);

  if (shown.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Aramana uygun aktif ihale ilanı bulunamadı.',
      innerX,
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  shown.forEach((listing, idx) => {
    const ry = startY + panelPadY + idx * rowH + Math.floor(rowH / 2);
    const nameTr = resolveItemNameTr(byId, listing.key || listing.item);
    const label = listing.amount > 1 ? `${nameTr} x${listing.amount}` : nameTr;

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    const priceStr = formatMinorMoney(listing.price);
    drawMcText(ctx, priceStr, rightX, ry, MC.green, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 400);
    const sellerX = rightX - 196;
    const sellerStr = truncateText(ctx, listing.seller, 220);
    const sellerW = Math.ceil(ctx.measureText(sellerStr).width);
    drawMcText(ctx, sellerStr, sellerX, ry, MC.textSecondary, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    const maxItemW = Math.max(180, sellerX - sellerW - 24 - innerX);
    drawMcText(ctx, truncateText(ctx, label, maxItemW), innerX, ry, MC.text);
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 6. /siparisler — Live Open Buy Orders Card
// ============================================================================

export function renderOrdersCard(options: {
  orders: TesmpMeOrder[];
  byId: Map<string, TesmpMeItemInfo>;
  query?: string;
  sortLabel: string;
  totalMatched: number;
}): Buffer {
  const { orders, byId, query, sortLabel, totalMatched } = options;
  const shown = orders.slice(0, 10);

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const title = query ? `Siparişler: ${query}` : 'Açık siparişler';
  const subtitle = `${formatInt(totalMatched)} sipariş  ·  Sıralama: ${sortLabel}`;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title,
    subtitle,
    brand: 'tesmp.me',
  });

  const panelPadY = px(6);
  const rowH = FONT_SIZE.label + 20; // 40 px
  const panelH =
    shown.length > 0 ? panelPadY * 2 + shown.length * rowH : px(24);
  const HEIGHT = startY + panelH + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);
  drawHeader(ctx, WIDTH, { title, subtitle, brand: 'tesmp.me' });
  drawBevelPanel(ctx, gap, startY, contentW, panelH);

  const innerX = gap + px(6);
  const rightX = gap + contentW - px(6);

  if (shown.length === 0) {
    setMcFont(ctx, FONT_SIZE.label, 400);
    ctx.textBaseline = 'middle';
    drawMcText(
      ctx,
      'Aramana uygun açık sipariş bulunamadı.',
      innerX,
      startY + Math.floor(panelH / 2),
      MC.textSecondary
    );
    return canvas.toBuffer('image/png');
  }

  shown.forEach((order, idx) => {
    const ry = startY + panelPadY + idx * rowH + Math.floor(rowH / 2);
    const nameTr = resolveItemNameTr(byId, order.key || order.item);

    setMcFont(ctx, FONT_SIZE.label, 700);
    ctx.textBaseline = 'middle';
    const unitStr = `${formatMinorMoney(order.unitPrice)}/adet`;
    drawMcText(ctx, unitStr, rightX, ry, MC.green, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 400);
    const progressStr = `${formatInt(order.delivered)}/${formatInt(order.amount)}`;
    const progX = rightX - 240;
    drawMcText(ctx, progressStr, progX, ry, MC.textSecondary, 'right', 2);

    const buyerX = progX - 156;
    const buyerStr = truncateText(ctx, order.buyer, 190);
    const buyerW = Math.ceil(ctx.measureText(buyerStr).width);
    drawMcText(ctx, buyerStr, buyerX, ry, MC.textSecondary, 'right', 2);

    setMcFont(ctx, FONT_SIZE.label, 700);
    const maxItemW = Math.max(160, buyerX - buyerW - 24 - innerX);
    drawMcText(ctx, truncateText(ctx, nameTr, maxItemW), innerX, ry, MC.text);
  });

  return canvas.toBuffer('image/png');
}

// ============================================================================
// 7. /fiyat — Item Worth + Live Auction & Order Market Card
// ============================================================================

export function renderItemPriceCard(options: {
  item: TesmpMeItemInfo;
  worthMinor: number | null;
  listings: TesmpMeListing[];
  orders: TesmpMeOrder[];
}): Buffer {
  const { item, worthMinor, listings, orders } = options;

  const auctionUnitPrices = listings
    .filter((l) => l.amount > 0)
    .map((l) => l.price / l.amount)
    .sort((a, b) => a - b);

  const minAuctionUnit = auctionUnitPrices[0] ?? null;
  const medianAuctionUnit =
    auctionUnitPrices.length > 0
      ? auctionUnitPrices[Math.floor(auctionUnitPrices.length / 2)]
      : null;

  const maxOrderUnit =
    orders.length > 0
      ? Math.max(...orders.map((o) => o.unitPrice))
      : null;

  const WIDTH = CARD_WIDTH; // 1080 px
  const gap = px(6); // 24 px
  const contentW = WIDTH - gap * 2;

  const subtitle = `${item.category}  ·  ${formatInt(listings.length)} ihale  ·  ${formatInt(orders.length)} sipariş`;

  const probe = createMcCanvas(WIDTH, 200).ctx;
  const startY = drawHeader(probe, WIDTH, {
    title: item.nameTr,
    subtitle,
    brand: 'tesmp.me',
  });

  const p1H = px(32); // 128 px
  const p2H = px(32); // 128 px
  const HEIGHT = startY + p1H + gap + p2H + gap;

  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);
  drawBackground(ctx, WIDTH, HEIGHT);

  drawHeader(ctx, WIDTH, {
    title: item.nameTr,
    subtitle,
    brand: 'tesmp.me',
  });

  const innerX = gap + px(6);
  const colGap = px(5);
  const col3W = Math.floor((contentW - px(12) - colGap * 2) / 3);

  // Panel 1: /sell Server Prices (Birim | 1 Stack | 1 Shulker)
  drawBevelPanel(ctx, gap, startY, contentW, p1H);

  const stackQty = item.stackSize || 64;
  const shulkerQty = stackQty * 27;

  drawSlotMetric(ctx, {
    x: innerX,
    y: startY + px(8),
    maxWidth: col3W,
    icon: ICONS_16.coin,
    label: '/sell birim fiyat',
    value: worthMinor != null ? formatMinorMoney(worthMinor) : 'Satılamaz',
  });

  drawSlotMetric(ctx, {
    x: innerX + col3W + colGap,
    y: startY + px(8),
    maxWidth: col3W,
    icon: ICONS_16.grass,
    label: `1 stack (${stackQty})`,
    value: worthMinor != null ? formatMinorMoney(worthMinor * stackQty) : '—',
  });

  drawSlotMetric(ctx, {
    x: innerX + (col3W + colGap) * 2,
    y: startY + px(8),
    maxWidth: col3W,
    icon: ICONS_16.emerald,
    label: `1 shulker (${formatInt(shulkerQty)})`,
    value:
      worthMinor != null
        ? formatCompactMinorMoney(worthMinor * shulkerQty)
        : '—',
  });

  // Panel 2: Live Player Market (En ucuz ihale | Medyan ihale | En yüksek sipariş)
  const p2Y = startY + p1H + gap;
  drawBevelPanel(ctx, gap, p2Y, contentW, p2H);

  drawSlotMetric(ctx, {
    x: innerX,
    y: p2Y + px(8),
    maxWidth: col3W,
    icon: ICONS_16.sword,
    label: 'En ucuz ihale',
    value: minAuctionUnit != null ? `${formatMinorMoney(minAuctionUnit)}` : 'İlan yok',
    valueColor: minAuctionUnit != null ? MC.green : MC.textSecondary,
  });

  drawSlotMetric(ctx, {
    x: innerX + col3W + colGap,
    y: p2Y + px(8),
    maxWidth: col3W,
    icon: ICONS_16.star,
    label: 'Medyan ihale',
    value: medianAuctionUnit != null ? `${formatMinorMoney(medianAuctionUnit)}` : '—',
  });

  drawSlotMetric(ctx, {
    x: innerX + (col3W + colGap) * 2,
    y: p2Y + px(8),
    maxWidth: col3W,
    icon: ICONS_16.book,
    label: 'En iyi sipariş',
    value: maxOrderUnit != null ? `${formatMinorMoney(maxOrderUnit)}` : 'Sipariş yok',
  });

  return canvas.toBuffer('image/png');
}

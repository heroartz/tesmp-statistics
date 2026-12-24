import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  COLORS,
  FONTS,
  GLYPHS,
  createMcCanvas,
  drawArchitecturalBlock,
  drawBadge,
  drawCardBase,
  drawCleanFooter,
  drawDividerH,
  drawDividerV,
  drawMonoGlyph,
  drawProgressBar,
  drawSurface,
  formatDateTr,
  formatMoney,
  formatNumber,
  formatPlaytime,
  formatRelativeTr,
  loadRemoteImage,
  truncateTextToWidth,
} from './mcCanvas.js';
import {
  getPlayerBodyUrl,
  getPlayerHeadUrl,
  type TesmpPlayerProfile,
} from './tesmp.js';

export interface RankBadgeStyle {
  label: string;
  fill: string;
  border: string;
  text: string;
  podiumAccent: string;
}

/**
 * Low-saturation, disciplined rank badge styles (no neon borders, no glow).
 */
export function getRankBadgeStyle(rank: string | null): RankBadgeStyle {
  const upper = (rank ?? '').trim().toLocaleUpperCase('tr-TR');

  if (upper.includes('KURUCU')) {
    return {
      label: rank ?? 'KURUCU',
      fill: 'rgba(248, 113, 113, 0.12)',
      border: 'rgba(248, 113, 113, 0.28)',
      text: '#FCA5A5',
      podiumAccent: 'rgba(248, 113, 113, 0.45)',
    };
  }
  if (upper.includes('GELİŞTİRİCİ') || upper.includes('DEV')) {
    return {
      label: rank ?? 'GELİŞTİRİCİ',
      fill: 'rgba(56, 189, 248, 0.12)',
      border: 'rgba(56, 189, 248, 0.28)',
      text: '#7DD3FC',
      podiumAccent: 'rgba(56, 189, 248, 0.45)',
    };
  }
  if (upper.includes('TE+')) {
    return {
      label: rank ?? 'TE+',
      fill: COLORS.accentBg,
      border: COLORS.accentBorder,
      text: COLORS.accent,
      podiumAccent: 'rgba(245, 196, 81, 0.55)',
    };
  }
  if (upper.includes('VIP+')) {
    return {
      label: rank ?? 'VIP+',
      fill: 'rgba(192, 132, 252, 0.12)',
      border: 'rgba(192, 132, 252, 0.28)',
      text: '#D8B4FE',
      podiumAccent: 'rgba(192, 132, 252, 0.42)',
    };
  }
  if (upper.includes('VIP')) {
    return {
      label: rank ?? 'VIP',
      fill: COLORS.positiveBg,
      border: COLORS.positiveBorder,
      text: '#6EE7B7',
      podiumAccent: 'rgba(52, 211, 153, 0.42)',
    };
  }
  return {
    label: rank || 'OYUNCU',
    fill: 'rgba(255, 255, 255, 0.05)',
    border: COLORS.borderStrong,
    text: COLORS.textSecondary,
    podiumAccent: 'rgba(255, 255, 255, 0.22)',
  };
}

function drawArchitecturalPodium(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  topAccent: string,
  scale = 1
): void {
  // Subtle ambient ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    topCy + Math.round(74 * scale),
    Math.round(118 * scale),
    Math.round(28 * scale),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Lower plinth
  drawArchitecturalBlock(
    ctx,
    cx,
    topCy + Math.round(30 * scale),
    Math.round(114 * scale),
    Math.round(52 * scale),
    Math.round(26 * scale),
    {
      top: '#18181D',
      left: '#131317',
      right: '#0E0E11',
      edge: 'rgba(255, 255, 255, 0.08)',
    }
  );

  // Upper pedestal
  drawArchitecturalBlock(
    ctx,
    cx,
    topCy,
    Math.round(80 * scale),
    Math.round(37 * scale),
    Math.round(34 * scale),
    {
      top: '#202027',
      left: '#18181E',
      right: '#121216',
      edge: 'rgba(255, 255, 255, 0.12)',
      topAccent,
    }
  );

  // Boot contact shadow on top diamond
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    topCy + Math.round(4 * scale),
    Math.round(44 * scale),
    Math.round(15 * scale),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

export async function renderPlayerCard(
  profile: TesmpPlayerProfile
): Promise<Buffer> {
  const WIDTH = 1080;
  const HEIGHT = 610;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const rankStyle = getRankBadgeStyle(profile.rank);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawCardBase(ctx, WIDTH, HEIGHT);

  const pad = 32;
  const footerHeight = 48;
  const bodyBottom = HEIGHT - footerHeight - 16;

  // 1. Left Stage Surface (Single clean dark container for 3D full-body skin on podium)
  const stageX = pad;
  const stageY = pad;
  const stageW = 304;
  const stageH = bodyBottom - stageY;

  drawSurface(ctx, stageX, stageY, stageW, stageH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const stageCx = stageX + Math.floor(stageW / 2);
  const podiumTopCy = stageY + 380;
  drawArchitecturalPodium(ctx, stageCx, podiumTopCy, rankStyle.podiumAccent, 0.96);

  if (skinImage) {
    const targetH = 350;
    const aspect = skinImage.width / skinImage.height;
    const targetW = Math.round(targetH * aspect);
    const skinX = Math.round(stageCx - targetW / 2);
    const skinY = Math.round(podiumTopCy + 14 - targetH);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
  }

  // Minimal flat status badge centered below podium
  const statusText = profile.online ? 'Çevrimiçi' : 'Çevrimdışı';
  ctx.font = `600 12px "${FONTS.sans}", sans-serif`;
  const estBadgeW = Math.ceil(ctx.measureText(statusText).width) + 32;
  drawBadge(
    ctx,
    Math.round(stageCx - estBadgeW / 2),
    stageY + stageH - 42,
    statusText,
    {
      fill: profile.online ? COLORS.positiveBg : 'rgba(255, 255, 255, 0.04)',
      border: profile.online ? COLORS.positiveBorder : COLORS.border,
      textColor: profile.online ? COLORS.positive : COLORS.textMuted,
      dotColor: profile.online ? COLORS.positive : '#71717A',
      height: 26,
      fontSize: 12,
    }
  );

  // 2. Right Column — Strict Grid Alignment
  const rightX = stageX + stageW + 24;
  const rightW = WIDTH - rightX - pad;

  // Header row: Brand on right, Rank + Team badges on left
  ctx.font = `700 16px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.accent;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('TESMP.NET', rightX + rightW, stageY + 4);

  let badgeX = rightX;
  badgeX +=
    drawBadge(ctx, badgeX, stageY, rankStyle.label.toLocaleUpperCase('tr-TR'), {
      fill: rankStyle.fill,
      border: rankStyle.border,
      textColor: rankStyle.text,
      height: 24,
      fontSize: 11,
    }) + 8;

  if (profile.team) {
    drawBadge(ctx, badgeX, stageY, `Takım · ${profile.team}`, {
      fill: 'rgba(255, 255, 255, 0.04)',
      border: COLORS.border,
      textColor: COLORS.textSecondary,
      height: 24,
      fontSize: 11,
    });
  }

  // Player Name (Display Pixel Font — crisp white, no drop shadow)
  const nameSize = profile.name.length > 13 ? 34 : 38;
  ctx.font = `700 ${nameSize}px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.textPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    truncateTextToWidth(ctx, profile.name, rightW),
    rightX,
    stageY + 34
  );

  // Hairline divider under header
  const headerDivY = stageY + 86;
  drawDividerH(ctx, rightX, headerDivY, rightW);

  // 3. Unified PvP Container (3 metrics + flat 5px ratio bar inside ONE surface)
  const pvpY = headerDivY + 18;
  const pvpH = 170;
  drawSurface(ctx, rightX, pvpY, rightW, pvpH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const colW = rightW / 3;
  const totalFights = profile.kills + profile.deaths;
  const winRate =
    totalFights > 0 ? Math.round((profile.kills / totalFights) * 100) : 0;

  const pvpMetrics = [
    { label: 'Öldürme', value: formatNumber(profile.kills), glyph: GLYPHS.sword },
    { label: 'Ölüm', value: formatNumber(profile.deaths), glyph: GLYPHS.skull },
    { label: 'KDR Oranı', value: profile.kdr.toFixed(2), glyph: GLYPHS.star, accent: true },
  ];

  const metricZoneH = 104;
  pvpMetrics.forEach((metric, idx) => {
    const cellX = Math.round(rightX + idx * colW);
    if (idx > 0) {
      drawDividerV(ctx, cellX, pvpY + 16, metricZoneH - 24);
    }

    // Small muted glyph directly on surface (NO box)
    drawMonoGlyph(
      ctx,
      [...metric.glyph],
      cellX + 22,
      pvpY + 22,
      2,
      metric.accent ? COLORS.accent : COLORS.textMuted
    );

    ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(metric.label, cellX + 46, pvpY + 23);

    // Tabular monospace figure
    ctx.font = `700 32px "${FONTS.mono}", monospace`;
    ctx.fillStyle = metric.accent ? COLORS.accent : COLORS.textPrimary;
    ctx.fillText(metric.value, cellX + 22, pvpY + 50);
  });

  // Internal 1px divider separating metrics from PvP progress strip
  const barSectionY = pvpY + metricZoneH;
  drawDividerH(ctx, rightX + 20, barSectionY, rightW - 40);

  ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('PvP Başarı Oranı', rightX + 22, barSectionY + 16);

  ctx.font = `600 12px "${FONTS.mono}", monospace`;
  ctx.fillStyle = totalFights > 0 ? COLORS.textPrimary : COLORS.textDim;
  ctx.textAlign = 'right';
  ctx.fillText(
    totalFights > 0
      ? `%${winRate}  (${formatNumber(profile.kills)} / ${formatNumber(profile.deaths)})`
      : 'Veri yok',
    rightX + rightW - 22,
    barSectionY + 16
  );

  drawProgressBar(
    ctx,
    rightX + 22,
    barSectionY + 42,
    rightW - 44,
    5,
    totalFights > 0 ? winRate / 100 : 0,
    {
      fillColor: totalFights > 0 ? COLORS.positive : COLORS.track,
      trackColor: totalFights > 0 ? 'rgba(248, 113, 113, 0.28)' : COLORS.track,
    }
  );

  // 4. Unified World & Activity Container (2x2 grid separated by crisp 1px cross dividers)
  const worldY = pvpY + pvpH + 18;
  const worldH = bodyBottom - worldY;
  drawSurface(ctx, rightX, worldY, rightW, worldH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const halfW = Math.floor(rightW / 2);
  const halfH = Math.floor(worldH / 2);
  drawDividerV(ctx, rightX + halfW, worldY + 16, worldH - 32);
  drawDividerH(ctx, rightX + 20, worldY + halfH, rightW - 40);

  const worldMetrics = [
    { label: 'Oyun Süresi', value: formatPlaytime(profile.playtime_seconds), glyph: GLYPHS.clock },
    { label: 'Mob Öldürme', value: formatNumber(profile.mobs_killed), glyph: GLYPHS.creeper },
    { label: 'Kırılan Blok', value: formatNumber(profile.blocks_broken), glyph: GLYPHS.pickaxe },
    { label: 'Koyulan Blok', value: formatNumber(profile.blocks_placed), glyph: GLYPHS.cube },
  ];

  worldMetrics.forEach((metric, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = rightX + col * halfW;
    const cy = worldY + row * halfH;

    drawMonoGlyph(ctx, [...metric.glyph], cx + 22, cy + 22, 2, COLORS.textMuted);

    ctx.font = `500 12px "${FONTS.sans}", sans-serif`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(metric.label, cx + 46, cy + 23);

    ctx.font = `600 26px "${FONTS.mono}", monospace`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.fillText(metric.value, cx + 22, cy + 48);
  });

  // 5. Flat Divider Footer (NO enclosing box)
  const hasBalances = profile.money_minor != null || profile.shards != null;
  const firstSeen = `İlk Giriş: ${formatDateTr(profile.first_seen_at)}`;
  const lastSeen = profile.online
    ? 'Şu an oyunda'
    : `Son Görülme: ${formatRelativeTr(profile.last_seen_at)}`;

  if (hasBalances) {
    const balParts: string[] = [];
    if (profile.money_minor != null) balParts.push(formatMoney(profile.money_minor));
    if (profile.shards != null) balParts.push(`${formatNumber(profile.shards)} Shard`);
    drawCleanFooter(
      ctx,
      WIDTH,
      HEIGHT,
      `${firstSeen}  ·  ${lastSeen}`,
      balParts.join('  ·  '),
      COLORS.accent
    );
  } else {
    drawCleanFooter(
      ctx,
      WIDTH,
      HEIGHT,
      `${firstSeen}  ·  ${lastSeen}`,
      `UUID ${profile.uuid.slice(0, 8)}`,
      COLORS.textMuted
    );
  }

  return canvas.toBuffer('image/png');
}

export async function renderSkinCard(
  playerName: string,
  view: 'body' | 'head',
  rank: string | null = null
): Promise<Buffer> {
  const WIDTH = 680;
  const HEIGHT = 660;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const rankStyle = getRankBadgeStyle(rank);
  const imageUrl =
    view === 'head'
      ? getPlayerHeadUrl(playerName, 256)
      : getPlayerBodyUrl(playerName, 256);
  const skinImage = await loadRemoteImage(imageUrl);

  drawCardBase(ctx, WIDTH, HEIGHT);

  const pad = 32;

  // Brand top-right
  ctx.font = `700 16px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.accent;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('TESMP.NET', WIDTH - pad, pad + 4);

  // Rank & view badges top-left
  let bx = pad;
  if (rank) {
    bx +=
      drawBadge(ctx, bx, pad, rankStyle.label.toLocaleUpperCase('tr-TR'), {
        fill: rankStyle.fill,
        border: rankStyle.border,
        textColor: rankStyle.text,
      }) + 8;
  }
  drawBadge(
    ctx,
    bx,
    pad,
    view === 'head' ? '3D Kafa' : '3D Tam Vücut',
    {
      fill: 'rgba(255, 255, 255, 0.04)',
      border: COLORS.border,
      textColor: COLORS.textMuted,
    }
  );

  // Display title
  ctx.font = `700 34px "${FONTS.display}", sans-serif`;
  ctx.fillStyle = COLORS.textPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(playerName, pad, pad + 32);

  // Clean unified stage container
  const stageY = 114;
  const stageH = HEIGHT - stageY - 64;
  drawSurface(ctx, pad, stageY, WIDTH - pad * 2, stageH, {
    fill: COLORS.surface,
    border: COLORS.border,
    radius: 8,
  });

  const cx = Math.floor(WIDTH / 2);
  const podiumTopCy = stageY + 356;
  drawArchitecturalPodium(ctx, cx, podiumTopCy, rankStyle.podiumAccent, 1.12);

  if (skinImage) {
    ctx.imageSmoothingEnabled = false;
    if (view === 'body') {
      const targetH = 368;
      const aspect = skinImage.width / skinImage.height;
      const targetW = Math.round(targetH * aspect);
      const sx = Math.round(cx - targetW / 2);
      const sy = Math.round(podiumTopCy + 16 - targetH);
      ctx.drawImage(skinImage, sx, sy, targetW, targetH);
    } else {
      const targetSize = 224;
      const sx = Math.round(cx - targetSize / 2);
      const sy = Math.round(podiumTopCy - 252);
      ctx.drawImage(skinImage, sx, sy, targetSize, targetSize);
    }
    ctx.imageSmoothingEnabled = true;
  }

  drawCleanFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'TeSMP Karakter Önizleme',
    `tesmp.net/oyuncu/${playerName}`,
    COLORS.textMuted
  );

  return canvas.toBuffer('image/png');
}

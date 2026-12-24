import type { SKRSContext2D } from '@napi-rs/canvas';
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
  drawOreIsometricBlock,
  drawOrePanel,
  drawOreXpBar,
  drawPixelSprite,
  drawText,
  formatDateTr,
  formatMoney,
  formatNumber,
  formatPlaytime,
  formatRelativeTr,
  loadRemoteImage,
  measureSpacedText,
  truncateTextToWidth,
} from './mcCanvas.js';
import {
  getPlayerBodyUrl,
  getPlayerHeadUrl,
  type TesmpPlayerProfile,
} from './tesmp.js';

export interface RankTagStyle {
  label: string;
  fill: string;
  border: string;
  text: string;
}

export function getRankTagStyle(rank: string | null): RankTagStyle {
  const upper = (rank ?? '').trim().toLocaleUpperCase('tr-TR');

  if (upper.includes('KURUCU')) {
    return {
      label: rank ?? 'KURUCU',
      fill: ORE.dangerBg,
      border: ORE.dangerBorder,
      text: '#F29CA3',
    };
  }
  if (upper.includes('GELİŞTİRİCİ') || upper.includes('DEV')) {
    return {
      label: rank ?? 'GELİŞTİRİCİ',
      fill: '#162830',
      border: '#2B5566',
      text: '#8EDDF5',
    };
  }
  if (upper.includes('TE+')) {
    return {
      label: rank ?? 'TE+',
      fill: ORE.accentBg,
      border: ORE.accentBorder,
      text: ORE.accent,
    };
  }
  if (upper.includes('VIP+')) {
    return {
      label: rank ?? 'VIP+',
      fill: '#241B30',
      border: '#4C3666',
      text: '#D2B5F7',
    };
  }
  if (upper.includes('VIP')) {
    return {
      label: rank ?? 'VIP',
      fill: ORE.onlineBg,
      border: ORE.onlineBorder,
      text: '#8CE69B',
    };
  }
  return {
    label: rank || 'OYUNCU',
    fill: ORE.surfaceRaised,
    border: '#3A3A47',
    text: ORE.textSecondary,
  };
}

function drawStonePodium(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  scale = 1
): void {
  // Ground shadow directly beneath lower deepslate slab
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    topCy + Math.round(76 * scale),
    Math.round(120 * scale),
    Math.round(28 * scale),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Lower wide stone-brick plinth
  drawOreIsometricBlock(
    ctx,
    cx,
    topCy + Math.round(32 * scale),
    Math.round(116 * scale),
    Math.round(52 * scale),
    Math.round(28 * scale),
    {
      top: '#26262F',
      left: '#1D1D24',
      right: '#15151B',
      outline: ORE.borderDark,
    }
  );

  // Upper carved stone podium with single restrained TeSMP Gold trim
  drawOreIsometricBlock(
    ctx,
    cx,
    topCy,
    Math.round(82 * scale),
    Math.round(38 * scale),
    Math.round(34 * scale),
    {
      top: '#32323E',
      left: '#262630',
      right: '#1C1C24',
      outline: ORE.borderDark,
      rimAccent: ORE.accent,
    }
  );

  // Boot contact shadow on top diamond face
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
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
  const HEIGHT = 616;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const rankStyle = getRankTagStyle(profile.rank);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawOreBase(ctx, WIDTH, HEIGHT);

  const pad = 32;
  const bodyBottom = HEIGHT - 64;

  // 1. Left OreUI Stage (Recessed obsidian stage for 3D full-body skin on stone podium)
  const stageX = pad;
  const stageY = pad;
  const stageW = 312;
  const stageH = bodyBottom - stageY;

  drawOrePanel(ctx, stageX, stageY, stageW, stageH, {
    fill: ORE.surfaceRecessed,
    recessed: true,
  });

  const stageCx = stageX + Math.floor(stageW / 2);
  const podiumTopCy = stageY + 382;
  drawStonePodium(ctx, stageCx, podiumTopCy, 0.98);

  if (skinImage) {
    const targetH = 354;
    const aspect = skinImage.width / skinImage.height;
    const targetW = Math.round(targetH * aspect);
    const skinX = Math.round(stageCx - targetW / 2);
    const skinY = Math.round(podiumTopCy + 14 - targetH);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, targetW, targetH);
  }

  // Centered 0px OreUI status badge below podium
  const statusLabel = profile.online ? 'ÇEVRİMİÇİ' : 'ÇEVRİMDIŞI';
  ctx.font = `600 12px "${FONTS.mono}", monospace`;
  const estW = Math.ceil(measureSpacedText(ctx, statusLabel, 0.8)) + 34;
  drawOreBadge(
    ctx,
    Math.round(stageCx - estW / 2),
    stageY + stageH - 42,
    statusLabel,
    {
      fill: profile.online ? ORE.onlineBg : ORE.surfaceRaised,
      border: profile.online ? ORE.onlineBorder : '#343440',
      textColor: profile.online ? ORE.onlineShine : ORE.textLabel,
      dotColor: profile.online ? ORE.online : ORE.textDim,
      height: 26,
    }
  );

  // 2. Right Column — Strict OreUI Grid
  const rightX = stageX + stageW + 24;
  const rightW = WIDTH - rightX - pad;

  // Top-right TESMP.NET brand mark (single accent, pixel font, no box)
  ctx.font = `700 18px "${FONTS.pixel}", sans-serif`;
  ctx.textBaseline = 'top';
  drawText(ctx, 'TESMP.NET', rightX + rightW, stageY + 6, ORE.accent, {
    shadow: 2,
    letterSpacing: 1.5,
    align: 'right',
  });

  // Player Name (Primary heading in crisp Pixelify Sans)
  const nameSize = profile.name.length > 13 ? 34 : 38;
  ctx.font = `700 ${nameSize}px "${FONTS.pixel}", sans-serif`;
  ctx.textBaseline = 'top';
  drawText(
    ctx,
    truncateTextToWidth(ctx, profile.name, rightW - 140, 1.2),
    rightX,
    stageY,
    ORE.textPrimary,
    { shadow: 2, letterSpacing: 1.2, align: 'left' }
  );

  // Rank & Team badges directly underneath name (no eyebrow above heading!)
  let tagX = rightX;
  const tagY = stageY + 46;
  tagX +=
    drawOreBadge(ctx, tagX, tagY, rankStyle.label.toLocaleUpperCase('tr-TR'), {
      fill: rankStyle.fill,
      border: rankStyle.border,
      textColor: rankStyle.text,
      height: 26,
    }) + 8;

  if (profile.team) {
    drawOreBadge(ctx, tagX, tagY, `TAKIM: ${profile.team}`, {
      fill: ORE.surfaceRaised,
      border: '#353542',
      textColor: ORE.textSecondary,
      height: 26,
    });
  }

  // Etched horizontal groove below header
  const headerGrooveY = stageY + 86;
  drawOreGrooveH(ctx, rightX, headerGrooveY, rightW);

  // 3. Unified PvP Block (Kills / Deaths / KDR + Thin Minecraft XP Bar in ONE OreUI panel)
  const pvpY = headerGrooveY + 18;
  const pvpH = 176;
  drawOrePanel(ctx, rightX, pvpY, rightW, pvpH, { fill: ORE.surface });

  const colW = Math.floor(rightW / 3);
  const totalFights = profile.kills + profile.deaths;
  const winRate =
    totalFights > 0 ? Math.round((profile.kills / totalFights) * 100) : 0;

  const pvpMetrics = [
    { label: 'ÖLDÜRME', value: formatNumber(profile.kills), icon: ICONS.sword, accent: false },
    { label: 'ÖLÜM', value: formatNumber(profile.deaths), icon: ICONS.skull, accent: false },
    { label: 'KDR ORANI', value: profile.kdr.toFixed(2), icon: ICONS.star, accent: true },
  ];

  const metricZoneH = 108;
  pvpMetrics.forEach((m, idx) => {
    const cx = rightX + idx * colW;
    if (idx > 0) {
      drawOreGrooveV(ctx, cx, pvpY + 16, metricZoneH - 22);
    }

    // Authentic pixel-art icon directly on panel (NO box)
    drawPixelSprite(ctx, m.icon.grid, m.icon.palette, cx + 22, pvpY + 20, 3);

    // Crisp spaced uppercase label
    ctx.font = `600 13px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(ctx, m.label, cx + 54, pvpY + 24, ORE.textLabel, {
      shadow: 1,
      letterSpacing: 0.9,
    });

    // Pure white tabular value with 2px pixel shadow
    ctx.font = `700 34px "${FONTS.mono}", monospace`;
    drawText(
      ctx,
      m.value,
      cx + 22,
      pvpY + 54,
      m.accent ? ORE.accent : ORE.textPrimary,
      { shadow: 2, letterSpacing: 0.6 }
    );
  });

  // Etched divider + clean thin Minecraft XP-style PvP ratio bar
  const xpSectionY = pvpY + metricZoneH;
  drawOreGrooveH(ctx, rightX + 18, xpSectionY, rightW - 36);

  ctx.font = `600 12px "${FONTS.mono}", monospace`;
  ctx.textBaseline = 'top';
  drawText(ctx, 'PVP BAŞARI ORANI', rightX + 22, xpSectionY + 16, ORE.textLabel, {
    shadow: 1,
    letterSpacing: 0.8,
  });

  drawText(
    ctx,
    totalFights > 0
      ? `%${winRate}  (${formatNumber(profile.kills)}K / ${formatNumber(profile.deaths)}D)`
      : 'HENÜZ PVP YOK',
    rightX + rightW - 22,
    xpSectionY + 16,
    totalFights > 0 ? ORE.textPrimary : ORE.textDim,
    { shadow: 1, letterSpacing: 0.5, align: 'right' }
  );

  drawOreXpBar(
    ctx,
    rightX + 22,
    xpSectionY + 40,
    rightW - 44,
    12,
    totalFights > 0 ? winRate / 100 : 0,
    {
      fillColor: totalFights > 0 ? ORE.online : ORE.xpTrack,
      shineColor: ORE.onlineShine,
      remainderColor: totalFights > 0 ? '#3A1F23' : ORE.xpTrack,
      ticks: 10,
    }
  );

  // 4. Unified World & Activity Panel (2x2 grid with etched pixel cross groove, NO icon boxes)
  const worldY = pvpY + pvpH + 18;
  const worldH = bodyBottom - worldY;
  drawOrePanel(ctx, rightX, worldY, rightW, worldH, { fill: ORE.surface });

  const halfW = Math.floor(rightW / 2);
  const halfH = Math.floor(worldH / 2);
  drawOreGrooveV(ctx, rightX + halfW, worldY + 16, worldH - 32);
  drawOreGrooveH(ctx, rightX + 18, worldY + halfH, rightW - 36);

  const worldMetrics = [
    { label: 'OYUN SÜRESİ', value: formatPlaytime(profile.playtime_seconds), icon: ICONS.clock },
    { label: 'MOB ÖLDÜRME', value: formatNumber(profile.mobs_killed), icon: ICONS.creeper },
    { label: 'KIRILAN BLOK', value: formatNumber(profile.blocks_broken), icon: ICONS.pickaxe },
    { label: 'KOYULAN BLOK', value: formatNumber(profile.blocks_placed), icon: ICONS.block },
  ];

  worldMetrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = rightX + col * halfW;
    const cy = worldY + row * halfH;

    // Pixel-art game icon directly on surface (NO extra box!)
    drawPixelSprite(ctx, m.icon.grid, m.icon.palette, cx + 22, cy + 26, 4);

    const tx = cx + 66;
    ctx.font = `600 13px "${FONTS.mono}", monospace`;
    ctx.textBaseline = 'top';
    drawText(ctx, m.label, tx, cy + 20, ORE.textLabel, {
      shadow: 1,
      letterSpacing: 0.8,
    });

    ctx.font = `700 26px "${FONTS.mono}", monospace`;
    drawText(ctx, m.value, tx, cy + 44, ORE.textPrimary, {
      shadow: 2,
      letterSpacing: 0.5,
    });
  });

  // 5. Clean Bottom Strip Footer (NO heavy separate box)
  const hasBalances = profile.money_minor != null || profile.shards != null;
  const firstSeen = `İLK GİRİŞ: ${formatDateTr(profile.first_seen_at)}`;
  const lastSeen = profile.online
    ? 'SON GÖRÜLME: ŞU AN OYUNDA'
    : `SON GÖRÜLME: ${formatRelativeTr(profile.last_seen_at)}`;

  if (hasBalances) {
    const parts: string[] = [];
    if (profile.money_minor != null) parts.push(formatMoney(profile.money_minor));
    if (profile.shards != null) parts.push(`${formatNumber(profile.shards)} SHARD`);
    drawOreFooter(
      ctx,
      WIDTH,
      HEIGHT,
      `${firstSeen}  |  ${lastSeen}`,
      parts.join('  |  '),
      ORE.accent
    );
  } else {
    drawOreFooter(
      ctx,
      WIDTH,
      HEIGHT,
      `${firstSeen}  |  ${lastSeen}`,
      `UUID ${profile.uuid.slice(0, 8)}`,
      ORE.textLabel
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

  const rankStyle = getRankTagStyle(rank);
  const imageUrl =
    view === 'head'
      ? getPlayerHeadUrl(playerName, 256)
      : getPlayerBodyUrl(playerName, 256);
  const skinImage = await loadRemoteImage(imageUrl);

  drawOreBase(ctx, WIDTH, HEIGHT);

  const pad = 32;

  ctx.font = `700 18px "${FONTS.pixel}", sans-serif`;
  ctx.textBaseline = 'top';
  drawText(ctx, 'TESMP.NET', WIDTH - pad, pad + 6, ORE.accent, {
    shadow: 2,
    letterSpacing: 1.5,
    align: 'right',
  });

  ctx.font = `700 34px "${FONTS.pixel}", sans-serif`;
  drawText(ctx, playerName, pad, pad, ORE.textPrimary, {
    shadow: 2,
    letterSpacing: 1.2,
  });

  let bx = pad;
  const by = pad + 44;
  if (rank) {
    bx +=
      drawOreBadge(ctx, bx, by, rankStyle.label.toLocaleUpperCase('tr-TR'), {
        fill: rankStyle.fill,
        border: rankStyle.border,
        textColor: rankStyle.text,
      }) + 8;
  }
  drawOreBadge(
    ctx,
    bx,
    by,
    view === 'head' ? '3D KAFA' : '3D TAM VÜCUT',
    {
      fill: ORE.surfaceRaised,
      border: '#353542',
      textColor: ORE.textLabel,
    }
  );

  // Recessed OreUI podium stage
  const stageY = 118;
  const stageH = HEIGHT - stageY - 64;
  drawOrePanel(ctx, pad, stageY, WIDTH - pad * 2, stageH, {
    fill: ORE.surfaceRecessed,
    recessed: true,
  });

  const cx = Math.floor(WIDTH / 2);
  const podiumTopCy = stageY + 354;
  drawStonePodium(ctx, cx, podiumTopCy, 1.12);

  if (skinImage) {
    ctx.imageSmoothingEnabled = false;
    if (view === 'body') {
      const targetH = 366;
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
  }

  drawOreFooter(
    ctx,
    WIDTH,
    HEIGHT,
    'TESMP 3D KARAKTER PODYUMU',
    `tesmp.net/oyuncu/${playerName}`,
    ORE.textLabel
  );

  return canvas.toBuffer('image/png');
}

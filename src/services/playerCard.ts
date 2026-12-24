import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  FONT_FAMILY,
  ICONS,
  createMcCanvas,
  drawCardBase,
  drawIsometricBlock,
  drawMinecraftBar,
  drawMinecraftPanel,
  drawPixelSprite,
  drawPixelText,
  formatDateTr,
  formatMoney,
  formatNumber,
  formatPlaytime,
  formatRelativeTr,
  hash2d,
  loadRemoteImage,
} from './mcCanvas.js';
import {
  getPlayerBodyUrl,
  getPlayerHeadUrl,
  type TesmpPlayerProfile,
} from './tesmp.js';

export interface RankTheme {
  label: string;
  bg: string;
  border: string;
  text: string;
  glow: string;
}

export function getRankTheme(rank: string | null): RankTheme {
  const upper = (rank ?? '').trim().toLocaleUpperCase('tr-TR');
  if (upper.includes('KURUCU')) {
    return {
      label: rank ?? 'KURUCU',
      bg: '#47151b',
      border: '#ff5555',
      text: '#ff8a8a',
      glow: 'rgba(255, 85, 85, 0.22)',
    };
  }
  if (upper.includes('GELİŞTİRİCİ') || upper.includes('DEV')) {
    return {
      label: rank ?? 'GELİŞTİRİCİ',
      bg: '#103540',
      border: '#55ffff',
      text: '#88ffff',
      glow: 'rgba(85, 255, 255, 0.20)',
    };
  }
  if (upper.includes('ADMIN') || upper.includes('YÖNETİCİ') || upper.includes('MOD')) {
    return {
      label: rank ?? 'YETKİLİ',
      bg: '#3f1c2e',
      border: '#ff55ff',
      text: '#ffa6ff',
      glow: 'rgba(255, 85, 255, 0.20)',
    };
  }
  if (upper.includes('TE+')) {
    return {
      label: rank ?? 'TE+',
      bg: '#40320d',
      border: '#ffd23f',
      text: '#ffe57f',
      glow: 'rgba(255, 210, 63, 0.24)',
    };
  }
  if (upper.includes('VIP+')) {
    return {
      label: rank ?? 'VIP+',
      bg: '#321b47',
      border: '#c084fc',
      text: '#e9d5ff',
      glow: 'rgba(192, 132, 252, 0.22)',
    };
  }
  if (upper.includes('VIP')) {
    return {
      label: rank ?? 'VIP',
      bg: '#143822',
      border: '#55ff55',
      text: '#86efac',
      glow: 'rgba(85, 255, 85, 0.20)',
    };
  }
  return {
    label: rank || 'OYUNCU',
    bg: '#232632',
    border: '#6b7280',
    text: '#d1d5db',
    glow: 'rgba(255, 210, 63, 0.14)',
  };
}

function drawPodium(
  ctx: SKRSContext2D,
  cx: number,
  topCy: number,
  accentColor: string,
  scale = 1
): void {
  // Ground shadow beneath lower podium
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    topCy + Math.round(84 * scale),
    Math.round(128 * scale),
    Math.round(32 * scale),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Lower wide stone-brick plinth
  drawIsometricBlock(
    ctx,
    cx,
    topCy + Math.round(34 * scale),
    Math.round(122 * scale),
    Math.round(56 * scale),
    Math.round(30 * scale),
    {
      top: '#343949',
      left: '#252936',
      right: '#1a1d27',
      outline: '#0b0d13',
    }
  );

  // Upper gilded chiseled podium block
  drawIsometricBlock(
    ctx,
    cx,
    topCy,
    Math.round(86 * scale),
    Math.round(40 * scale),
    Math.round(38 * scale),
    {
      top: '#474d61',
      topTrim: accentColor,
      left: '#323747',
      right: '#232735',
      outline: '#090b10',
      accentStripe: accentColor,
    }
  );

  // Contact shadow on top of podium directly under boots
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    topCy + Math.round(4 * scale),
    Math.round(48 * scale),
    Math.round(17 * scale),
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
  const HEIGHT = 620;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const rankTheme = getRankTheme(profile.rank);
  const skinImage = await loadRemoteImage(getPlayerBodyUrl(profile.name, 256));

  drawCardBase(ctx, WIDTH, HEIGHT);

  // Left Stage Panel (Podium + Full-Body Skin)
  const stageX = 28;
  const stageY = 28;
  const stageW = 326;
  const stageH = HEIGHT - 56;

  drawMinecraftPanel(ctx, stageX, stageY, stageW, stageH, {
    fill: '#0e1017',
    outerBorder: '#06070a',
    recessed: true,
  });

  const stageCx = stageX + Math.floor(stageW / 2);
  const spotlight = ctx.createRadialGradient(
    stageCx,
    stageY + 250,
    18,
    stageCx,
    stageY + 280,
    210
  );
  spotlight.addColorStop(0, rankTheme.glow);
  spotlight.addColorStop(0.55, 'rgba(255, 210, 63, 0.06)');
  spotlight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spotlight;
  ctx.fillRect(stageX + 4, stageY + 4, stageW - 8, stageH - 8);

  for (let i = 0; i < 18; i++) {
    const px = stageX + 20 + Math.floor(hash2d(i, 1, 99) * (stageW - 44));
    const py = stageY + 20 + Math.floor(hash2d(i, 2, 99) * (stageH - 140));
    const size = hash2d(i, 3, 99) > 0.65 ? 4 : 3;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255, 210, 63, 0.35)' : 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(px, py, size, size);
  }

  const podiumTopCy = stageY + 410;
  drawPodium(ctx, stageCx, podiumTopCy, rankTheme.border, 1);

  if (skinImage) {
    const targetH = 376;
    const aspect = skinImage.width / skinImage.height;
    const targetW = Math.round(targetH * aspect);
    const skinX = Math.round(stageCx - targetW / 2);
    const skinY = Math.round(podiumTopCy + 16 - targetH);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinImage, skinX, skinY, targetW, targetH);
  }

  // Centered status badge below podium
  const statusLabel = profile.online ? 'ÇEVRİMİÇİ' : 'ÇEVRİMDIŞI';
  ctx.font = `700 18px "${FONT_FAMILY}", sans-serif`;
  const statusTextW = Math.ceil(ctx.measureText(statusLabel).width);
  const statusContentW = 10 + 10 + statusTextW;
  const statusPillW = Math.max(186, statusContentW + 40);
  const statusPillH = 34;
  const statusPillX = Math.round(stageCx - statusPillW / 2);
  const statusPillY = stageY + stageH - 46;

  drawMinecraftPanel(ctx, statusPillX, statusPillY, statusPillW, statusPillH, {
    fill: profile.online ? '#123420' : '#1b1e28',
    outerBorder: '#07080c',
    topHighlight: profile.online ? '#22c55e' : '#3a4052',
    bottomShadow: profile.online ? '#0b2214' : '#101218',
  });

  const statusStartX = Math.round(stageCx - statusContentW / 2);
  ctx.fillStyle = profile.online ? '#55ff55' : '#6b7280';
  ctx.fillRect(statusStartX, statusPillY + 12, 10, 10);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawPixelText(
    ctx,
    statusLabel,
    statusStartX + 20,
    statusPillY + statusPillH / 2 + 1,
    profile.online ? '#86efac' : '#cbd5e1',
    2
  );

  // Right Side Header
  const rightX = stageX + stageW + 24;
  const rightW = WIDTH - rightX - 28;

  const brandText = 'TESMP.NET';
  ctx.font = `700 17px "${FONT_FAMILY}", sans-serif`;
  const brandW = Math.ceil(ctx.measureText(brandText).width) + 24;
  const brandX = rightX + rightW - brandW;
  const brandY = 32;
  drawMinecraftPanel(ctx, brandX, brandY, brandW, 32, {
    fill: '#241e0d',
    outerBorder: '#08090d',
    topHighlight: '#ffd23f',
    bottomShadow: '#141007',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, brandText, brandX + brandW / 2, brandY + 17, '#ffd23f', 2);

  ctx.font = `700 16px "${FONT_FAMILY}", sans-serif`;
  const rankLabel = rankTheme.label.toLocaleUpperCase('tr-TR');
  const rankW = Math.ceil(ctx.measureText(rankLabel).width) + 22;
  const rankY = 32;
  drawMinecraftPanel(ctx, rightX, rankY, rankW, 30, {
    fill: rankTheme.bg,
    outerBorder: '#07080b',
    topHighlight: rankTheme.border,
    bottomShadow: '#0b0c10',
  });
  ctx.textAlign = 'center';
  drawPixelText(ctx, rankLabel, rightX + rankW / 2, rankY + 16, rankTheme.text, 2);

  if (profile.team) {
    const teamLabel = `TAKIM: ${profile.team}`;
    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    const teamW = Math.min(260, Math.ceil(ctx.measureText(teamLabel).width) + 22);
    const teamX = rightX + rankW + 10;
    drawMinecraftPanel(ctx, teamX, rankY, teamW, 30, {
      fill: '#132a36',
      outerBorder: '#07080b',
      topHighlight: '#38bdf8',
      bottomShadow: '#0b1820',
    });
    ctx.textAlign = 'center';
    drawPixelText(ctx, teamLabel, teamX + teamW / 2, rankY + 16, '#bae6fd', 2);
  }

  const nameFontSize = profile.name.length > 13 ? 38 : 44;
  ctx.font = `700 ${nameFontSize}px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(ctx, profile.name, rightX, 72, '#ffffff', 3, 'rgba(0,0,0,0.85)');

  const divY = 128;
  ctx.fillStyle = '#07080b';
  ctx.fillRect(rightX, divY, rightW, 2);
  ctx.fillStyle = '#2d3244';
  ctx.fillRect(rightX, divY + 2, rightW, 2);

  // Primary PvP Cards Row
  const pvpY = 144;
  const pvpH = 104;
  const pvpGap = 14;
  const pvpCardW = Math.floor((rightW - pvpGap * 2) / 3);

  const totalFights = profile.kills + profile.deaths;
  const winRate =
    totalFights > 0 ? Math.round((profile.kills / totalFights) * 100) : 0;

  const primaryStats = [
    {
      label: 'ÖLDÜRME',
      value: formatNumber(profile.kills),
      accent: '#ff6b6b',
      valueColor: '#ff9e9e',
      icon: ICONS.sword,
    },
    {
      label: 'ÖLÜM',
      value: formatNumber(profile.deaths),
      accent: '#a78bfa',
      valueColor: '#ddd6fe',
      icon: ICONS.skull,
    },
    {
      label: 'KDR ORANI',
      value: profile.kdr.toFixed(2),
      accent: '#ffd23f',
      valueColor: '#ffe57f',
      icon: ICONS.star,
    },
  ];

  primaryStats.forEach((stat, idx) => {
    const cx = rightX + idx * (pvpCardW + pvpGap);
    const cardW = idx === primaryStats.length - 1 ? rightX + rightW - cx : pvpCardW;
    drawMinecraftPanel(ctx, cx, pvpY, cardW, pvpH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentTop: stat.accent,
      recessed: true,
    });

    drawPixelSprite(
      ctx,
      stat.icon.grid,
      stat.icon.palette,
      cx + cardW - 44,
      pvpY + 16,
      4
    );

    ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, stat.label, cx + 16, pvpY + 18, '#9ca3af', 1);

    ctx.font = `700 34px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, stat.value, cx + 16, pvpY + 46, stat.valueColor, 2);
  });

  // Minecraft XP Bar
  const xpY = 264;
  const xpH = 44;
  drawMinecraftPanel(ctx, rightX, xpY, rightW, xpH, {
    fill: '#141720',
    outerBorder: '#08090d',
    recessed: true,
  });

  ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, 'PVP BAŞARI ORANI', rightX + 14, xpY + 14, '#9ca3af', 1);

  ctx.textAlign = 'right';
  drawPixelText(
    ctx,
    totalFights > 0
      ? `%${winRate}  (${formatNumber(profile.kills)}K / ${formatNumber(profile.deaths)}D)`
      : 'Henüz PvP yok',
    rightX + rightW - 14,
    xpY + 14,
    totalFights > 0 ? '#86efac' : '#6b7280',
    1
  );

  drawMinecraftBar(ctx, rightX + 14, xpY + 26, rightW - 28, 10, totalFights > 0 ? winRate / 100 : 0, {
    fillColor: '#55ff55',
    highlightColor: '#b9fbc0',
    remainderColor: totalFights > 0 ? '#7f1d1d' : '#252a38',
    segments: 10,
  });

  // Secondary 2x2 Grid
  const gridY = 324;
  const gridGap = 14;
  const gridCardW = Math.floor((rightW - gridGap) / 2);
  const gridCardH = 92;

  const secondaryStats = [
    {
      label: 'OYUN SÜRESİ',
      value: formatPlaytime(profile.playtime_seconds),
      accent: '#ffd23f',
      icon: ICONS.clock,
    },
    {
      label: 'MOB ÖLDÜRME',
      value: formatNumber(profile.mobs_killed),
      accent: '#4ade80',
      icon: ICONS.creeper,
    },
    {
      label: 'KIRILAN BLOK',
      value: formatNumber(profile.blocks_broken),
      accent: '#38bdf8',
      icon: ICONS.pickaxe,
    },
    {
      label: 'KOYULAN BLOK',
      value: formatNumber(profile.blocks_placed),
      accent: '#f59e0b',
      icon: ICONS.block,
    },
  ];

  secondaryStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = rightX + col * (gridCardW + gridGap);
    const sy = gridY + row * (gridCardH + gridGap);

    drawMinecraftPanel(ctx, sx, sy, gridCardW, gridCardH, {
      fill: '#161923',
      outerBorder: '#08090d',
      accentLeft: stat.accent,
      recessed: true,
    });

    const iconBoxX = sx + 18;
    const iconBoxY = sy + Math.floor((gridCardH - 48) / 2);
    drawMinecraftPanel(ctx, iconBoxX, iconBoxY, 48, 48, {
      fill: '#0f121a',
      outerBorder: '#07080b',
      recessed: true,
    });
    drawPixelSprite(
      ctx,
      stat.icon.grid,
      stat.icon.palette,
      iconBoxX + 8,
      iconBoxY + 8,
      4
    );

    const textX = iconBoxX + 62;
    ctx.font = `600 15px "${FONT_FAMILY}", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawPixelText(ctx, stat.label, textX, sy + 18, '#9ca3af', 1);

    ctx.font = `700 28px "${FONT_FAMILY}", sans-serif`;
    drawPixelText(ctx, stat.value, textX, sy + 42, '#f8fafc', 2);
  });

  // Footer Bar
  const footerY = 538;
  const footerH = 54;
  drawMinecraftPanel(ctx, rightX, footerY, rightW, footerH, {
    fill: '#131620',
    outerBorder: '#08090d',
    recessed: true,
  });

  const hasBalances = profile.money_minor != null || profile.shards != null;
  ctx.font = `600 16px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const firstSeenText = `İlk Giriş: ${formatDateTr(profile.first_seen_at)}`;
  const lastSeenText = profile.online
    ? 'Son Görülme: Şu an oyunda'
    : `Son Görülme: ${formatRelativeTr(profile.last_seen_at)}`;

  if (hasBalances) {
    const balanceParts: string[] = [];
    if (profile.money_minor != null) balanceParts.push(formatMoney(profile.money_minor));
    if (profile.shards != null) balanceParts.push(`${formatNumber(profile.shards)} Shard`);

    drawPixelText(
      ctx,
      `${firstSeenText}   •   ${lastSeenText}`,
      rightX + 16,
      footerY + footerH / 2,
      '#cbd5e1',
      1
    );
    ctx.textAlign = 'right';
    drawPixelText(
      ctx,
      balanceParts.join('  |  '),
      rightX + rightW - 16,
      footerY + footerH / 2,
      '#ffd23f',
      1
    );
  } else {
    drawPixelText(ctx, firstSeenText, rightX + 16, footerY + footerH / 2, '#cbd5e1', 1);
    ctx.textAlign = 'right';
    drawPixelText(
      ctx,
      lastSeenText,
      rightX + rightW - 16,
      footerY + footerH / 2,
      profile.online ? '#86efac' : '#cbd5e1',
      1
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
  const HEIGHT = 660;
  const { canvas, ctx } = createMcCanvas(WIDTH, HEIGHT);

  const rankTheme = getRankTheme(rank);
  const imageUrl =
    view === 'head'
      ? getPlayerHeadUrl(playerName, 256)
      : getPlayerBodyUrl(playerName, 256);
  const skinImage = await loadRemoteImage(imageUrl);

  drawCardBase(ctx, WIDTH, HEIGHT);

  // Header strip inside card
  const padX = 28;
  ctx.font = `700 16px "${FONT_FAMILY}", sans-serif`;
  const viewLabel = view === 'head' ? '3D KAFA GÖRÜNÜMÜ' : '3D KARAKTER PODYUMU';
  const badgeW = Math.ceil(ctx.measureText(viewLabel).width) + 22;
  drawMinecraftPanel(ctx, padX, 28, badgeW, 30, {
    fill: rankTheme.bg,
    outerBorder: '#07080b',
    topHighlight: rankTheme.border,
    bottomShadow: '#0b0c10',
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawPixelText(ctx, viewLabel, padX + badgeW / 2, 44, rankTheme.text, 2);

  const brandText = 'TESMP.NET';
  const brandW = Math.ceil(ctx.measureText(brandText).width) + 24;
  drawMinecraftPanel(ctx, WIDTH - padX - brandW, 28, brandW, 30, {
    fill: '#241e0d',
    outerBorder: '#08090d',
    topHighlight: '#ffd23f',
    bottomShadow: '#141007',
  });
  drawPixelText(
    ctx,
    brandText,
    WIDTH - padX - brandW / 2,
    44,
    '#ffd23f',
    2
  );

  ctx.font = `700 38px "${FONT_FAMILY}", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawPixelText(ctx, playerName, padX, 66, '#ffffff', 3);

  // Grand Showcase Stage
  const stageX = 28;
  const stageY = 120;
  const stageW = WIDTH - 56;
  const stageH = HEIGHT - stageY - 28;

  drawMinecraftPanel(ctx, stageX, stageY, stageW, stageH, {
    fill: '#0e1017',
    outerBorder: '#06070a',
    recessed: true,
  });

  const cx = Math.floor(WIDTH / 2);
  const spotlight = ctx.createRadialGradient(
    cx,
    stageY + 230,
    24,
    cx,
    stageY + 250,
    270
  );
  spotlight.addColorStop(0, rankTheme.glow);
  spotlight.addColorStop(0.55, 'rgba(255, 210, 63, 0.08)');
  spotlight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spotlight;
  ctx.fillRect(stageX + 4, stageY + 4, stageW - 8, stageH - 8);

  for (let i = 0; i < 26; i++) {
    const px = stageX + 24 + Math.floor(hash2d(i, 11, 77) * (stageW - 48));
    const py = stageY + 24 + Math.floor(hash2d(i, 22, 77) * (stageH - 120));
    const size = hash2d(i, 33, 77) > 0.65 ? 5 : 3;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255, 210, 63, 0.42)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(px, py, size, size);
  }

  const podiumTopCy = stageY + 372;
  drawPodium(ctx, cx, podiumTopCy, rankTheme.border, 1.15);

  if (skinImage) {
    ctx.imageSmoothingEnabled = false;
    if (view === 'body') {
      const targetH = 384;
      const aspect = skinImage.width / skinImage.height;
      const targetW = Math.round(targetH * aspect);
      const sx = Math.round(cx - targetW / 2);
      const sy = Math.round(podiumTopCy + 18 - targetH);
      ctx.drawImage(skinImage, sx, sy, targetW, targetH);
    } else {
      const targetSize = 240;
      const sx = Math.round(cx - targetSize / 2);
      const sy = Math.round(podiumTopCy - 268);
      ctx.drawImage(skinImage, sx, sy, targetSize, targetSize);
    }
  }

  return canvas.toBuffer('image/png');
}

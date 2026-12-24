import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  TesmpApiError,
  fetchTesmpPlayerProfile,
  getPlayerHeadUrl,
  getPlayerProfileUrl,
  searchTesmpPlayers,
} from '../services/tesmp.js';

function formatPlaytime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} gün`);
  if (hours > 0) parts.push(`${hours} sa`);
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes} dk`);
  return parts.join(' ');
}

function toDiscordTimestamp(isoDate: string, style: 'R' | 'D' | 'f' = 'R'): string {
  const ms = Date.parse(isoDate);
  if (Number.isNaN(ms)) return 'Bilinmiyor';
  return `<t:${Math.floor(ms / 1000)}:${style}>`;
}

function formatNumber(n: number): string {
  return n.toLocaleString('tr-TR');
}

function formatMoney(moneyMinor: number): string {
  return `${(moneyMinor / 100).toLocaleString('tr-TR', {
    maximumFractionDigits: 2,
  })}$`;
}

export const oyuncuCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('oyuncu')
    .setDescription('TeSMP oyuncu profili ve istatistiklerini gösterir.')
    .addStringOption((option) =>
      option
        .setName('isim')
        .setDescription('Minecraft oyuncu adı')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().trim();
    if (!focused) {
      await interaction.respond([]);
      return;
    }

    try {
      const matches = await searchTesmpPlayers(focused);
      await interaction.respond(
        matches.slice(0, 25).map((player) => ({
          name: player.name,
          value: player.name,
        }))
      );
    } catch {
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    const rawName = interaction.options.getString('isim', true);
    await interaction.deferReply();

    try {
      const profile = await fetchTesmpPlayerProfile(rawName);
      const totalFights = profile.kills + profile.deaths;
      const winRate =
        totalFights > 0 ? Math.round((profile.kills / totalFights) * 100) : 0;

      const embed = new EmbedBuilder()
        .setColor(profile.online ? 0x57f287 : 0xffd23f)
        .setTitle(`${profile.online ? '🟢' : '⚫'} ${profile.name}`)
        .setURL(getPlayerProfileUrl(profile.name))
        .setThumbnail(getPlayerHeadUrl(profile.name, 128))
        .addFields(
          {
            name: 'Rütbe',
            value: profile.rank ? `\`${profile.rank}\`` : '`Oyuncu`',
            inline: true,
          },
          {
            name: 'Takım',
            value: profile.team ? `\`${profile.team}\`` : '`Yok`',
            inline: true,
          },
          {
            name: 'Oyun Süresi',
            value: `\`${formatPlaytime(profile.playtime_seconds)}\``,
            inline: true,
          },
          {
            name: '⚔️ PvP İstatistikleri',
            value: [
              `Öldürme: **${formatNumber(profile.kills)}**`,
              `Ölüm: **${formatNumber(profile.deaths)}**`,
              `KDR: **${profile.kdr.toFixed(2)}** (${winRate}%)`,
            ].join('\n'),
            inline: true,
          },
          {
            name: '⛏️ Dünya İstatistikleri',
            value: [
              `Mob Öldürme: **${formatNumber(profile.mobs_killed)}**`,
              `Kırılan Blok: **${formatNumber(profile.blocks_broken)}**`,
              `Koyulan Blok: **${formatNumber(profile.blocks_placed)}**`,
            ].join('\n'),
            inline: true,
          },
          {
            name: '🕒 Aktivite',
            value: [
              `Durum: **${profile.online ? 'Şu an oyunda' : 'Çevrimdışı'}**`,
              `İlk Giriş: ${toDiscordTimestamp(profile.first_seen_at, 'D')}`,
              `Son Görülme: ${
                profile.online
                  ? 'Şimdi'
                  : toDiscordTimestamp(profile.last_seen_at, 'R')
              }`,
            ].join('\n'),
            inline: true,
          }
        )
        .setFooter({ text: `UUID: ${profile.uuid} • tesmp.net` })
        .setTimestamp();

      if (profile.money_minor != null || profile.shards != null) {
        const balanceLines: string[] = [];
        if (profile.money_minor != null) {
          balanceLines.push(`Para: **${formatMoney(profile.money_minor)}**`);
        }
        if (profile.shards != null) {
          balanceLines.push(`Shard: **${formatNumber(profile.shards)}**`);
        }

        embed.addFields({
          name: '💰 Bakiye',
          value: balanceLines.join(' • '),
          inline: false,
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      if (error instanceof TesmpApiError) {
        if (error.status === 404) {
          await interaction.editReply(
            `❌ **${rawName}** adında bir TeSMP oyuncusu bulunamadı.`
          );
          return;
        }
        if (error.status === 400) {
          await interaction.editReply(`⚠️ ${error.message}`);
          return;
        }
      }

      console.error('[Command /oyuncu] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyuncu verisi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

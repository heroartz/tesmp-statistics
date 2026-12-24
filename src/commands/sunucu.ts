import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  fetchTesmpHomeData,
  fetchTesmpServerStatus,
} from '../services/tesmp.js';

function formatServerName(key: string): string {
  const lower = key.toLowerCase();
  if (lower === 'smp-lobi') return '🏠 Lobi';
  if (lower === 'smp-nether') return '🔥 Nether';
  if (lower === 'smp-end') return '🌌 End';

  const overworldMatch = /^smp-overworld-(\d+)$/.exec(lower);
  if (overworldMatch) {
    return `🌍 Overworld ${overworldMatch[1]}`;
  }

  return key
    .replace(/^smp-/, '')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const sunucuCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('sunucu')
    .setDescription('TeSMP sunucu durumu ve alt sunucu oyuncu dağılımını gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    const [statusResult, homeResult] = await Promise.allSettled([
      fetchTesmpServerStatus(),
      fetchTesmpHomeData(),
    ]);

    if (statusResult.status === 'rejected') {
      console.error('[Command /sunucu] Sunucu durumu alınamadı:', statusResult.reason);
      await interaction.editReply(
        '⚠️ TeSMP sunucu durumu şu anda alınamıyor. Lütfen biraz sonra tekrar dene.'
      );
      return;
    }

    const status = statusResult.value;
    const discordStats =
      homeResult.status === 'fulfilled' ? homeResult.value.discord : null;

    const serverEntries = Object.entries(status.servers).sort(([a], [b]) =>
      a.localeCompare(b, 'tr-TR', { numeric: true })
    );

    const breakdownLines =
      serverEntries.length > 0
        ? serverEntries.map(
            ([key, count]) =>
              `${formatServerName(key)}: **${count.toLocaleString('tr-TR')}**`
          )
        : ['Alt sunucu verisi bulunamadı.'];

    const embed = new EmbedBuilder()
      .setColor(status.live ? 0x57f287 : 0xed4245)
      .setTitle(status.live ? '🟢 TeSMP Sunucu Durumu' : '🔴 TeSMP Çevrimdışı')
      .setURL('https://tesmp.net')
      .addFields(
        {
          name: 'Aktif Oyuncu',
          value: `**${status.online.toLocaleString('tr-TR')}** oyuncu`,
          inline: true,
        },
        {
          name: 'Sunucu Adresi',
          value: `\`${status.address}\``,
          inline: true,
        },
        {
          name: 'Java Sürümü',
          value: `\`${status.java_version}\``,
          inline: true,
        },
        {
          name: '📊 Alt Sunucu Dağılımı',
          value: breakdownLines.join('\n'),
          inline: false,
        }
      )
      .setFooter({ text: 'tesmp.net • Canlı Sunucu Verisi' })
      .setTimestamp();

    if (discordStats) {
      embed.addFields({
        name: '💬 Discord Topluluğu',
        value: `Toplam **${discordStats.members.toLocaleString('tr-TR')}** üye • **${discordStats.online.toLocaleString('tr-TR')}** çevrimiçi`,
        inline: false,
      });
    }

    await interaction.editReply({ embeds: [embed] });
  },
};

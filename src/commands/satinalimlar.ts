import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  fetchTesmpHomeData,
  getPlayerProfileUrl,
} from '../services/tesmp.js';

function getPurchaseKindMeta(kind: string): { icon: string; label: string } {
  switch (kind) {
    case 'rank':
      return { icon: '👑', label: 'Rütbe' };
    case 'key':
      return { icon: '🗝️', label: 'Kasa Anahtarı' };
    case 'shard':
      return { icon: '💎', label: 'Shard' };
    default:
      return { icon: '🛒', label: 'Ürün' };
  }
}

export const satinalimlarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('satinalimlar')
    .setDescription('TeSMP mağazasındaki son satın alımları gösterir.')
    .addStringOption((option) =>
      option
        .setName('tur')
        .setDescription('Satın alım türüne göre filtrele')
        .setRequired(false)
        .addChoices(
          { name: 'Tümü', value: 'all' },
          { name: 'Rütbe', value: 'rank' },
          { name: 'Kasa Anahtarı', value: 'key' },
          { name: 'Shard', value: 'shard' }
        )
    )
    .addIntegerOption((option) =>
      option
        .setName('adet')
        .setDescription('Gösterilecek kayıt sayısı (1-10)')
        .setMinValue(1)
        .setMaxValue(10)
        .setRequired(false)
    ),

  async execute(interaction) {
    const kindFilter = interaction.options.getString('tur') ?? 'all';
    const limit = interaction.options.getInteger('adet') ?? 10;

    await interaction.deferReply();

    try {
      const home = await fetchTesmpHomeData();
      const filtered =
        kindFilter === 'all'
          ? home.purchases
          : home.purchases.filter((item) => item.kind === kindFilter);

      const items = filtered.slice(0, limit);

      if (items.length === 0) {
        await interaction.editReply(
          '🛒 Seçilen filtreye uygun son satın alım kaydı bulunamadı.'
        );
        return;
      }

      const lines = items.map((purchase, idx) => {
        const meta = getPurchaseKindMeta(purchase.kind);
        const unix = Math.floor(purchase.at / 1000);
        const profileLink = `[**${purchase.player}**](${getPlayerProfileUrl(purchase.player)})`;
        return `\`${idx + 1}.\` ${meta.icon} ${profileLink} — \`${purchase.product}\` • <t:${unix}:R>`;
      });

      const titleSuffix =
        kindFilter === 'all'
          ? ''
          : ` (${getPurchaseKindMeta(kindFilter).label})`;

      const embed = new EmbedBuilder()
        .setColor(0xffd23f)
        .setTitle(`🛒 Son Satın Alımlar${titleSuffix}`)
        .setURL('https://market.trduels.com/pages/tesmp')
        .setDescription(lines.join('\n'))
        .setFooter({ text: 'tesmp.net • Mağaza: market.trduels.com' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Command /satinalimlar] Hata:', error);
      await interaction.editReply(
        '⚠️ Son satın alımlar alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

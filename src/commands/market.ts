import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpMarketItems } from '../services/tesmp.js';

function formatTryPrice(amount: number): string {
  return `${amount.toLocaleString('tr-TR')} ₺`;
}

export const marketCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('market')
    .setDescription('TeSMP mağazasındaki öne çıkan ürünleri ve fiyatları gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const items = await fetchTesmpMarketItems();

      if (items.length === 0) {
        await interaction.editReply('🛍️ Mağaza ürünleri şu anda alınamadı.');
        return;
      }

      const embed = new EmbedBuilder()
        .setColor(0xffd23f)
        .setTitle('🛍️ TeSMP Mağaza — Öne Çıkan Ürünler')
        .setURL('https://market.trduels.com/pages/tesmp')
        .setFooter({ text: 'market.trduels.com/pages/tesmp' })
        .setTimestamp();

      for (const item of items) {
        const priceParts: string[] = [];
        if (item.oldPrice != null && item.oldPrice > item.price) {
          priceParts.push(`~~${formatTryPrice(item.oldPrice)}~~`);
        }
        priceParts.push(
          `**${formatTryPrice(item.price)}**${item.from ? ' (başlangıç)' : ''}`
        );

        embed.addFields({
          name: `${item.name} • ${item.section}`,
          value: `${priceParts.join(' ')} — [Mağazada Gör](${item.url})`,
          inline: false,
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Command /market] Hata:', error);
      await interaction.editReply(
        '⚠️ Mağaza ürünleri alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

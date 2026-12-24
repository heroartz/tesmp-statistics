import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderMarketCard } from '../services/botCards.js';
import { fetchTesmpMarketItems } from '../services/tesmp.js';

export const marketCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('market')
    .setDescription('TeSMP mağazasındaki öne çıkan ürünleri ve fiyatları kart olarak gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const items = await fetchTesmpMarketItems();

      if (items.length === 0) {
        await interaction.editReply('🛍️ Mağaza ürünleri şu anda alınamadı.');
        return;
      }

      const imageBuffer = await renderMarketCard(items);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_market.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('TeSMP Mağazasını Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://market.trduels.com/pages/tesmp')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /market] Hata:', error);
      await interaction.editReply(
        '⚠️ Mağaza ürünleri alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

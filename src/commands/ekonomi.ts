import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  fetchItemCatalog,
  fetchTesmpMeEconomy,
  fetchTesmpMeMarket,
  fetchTesmpMeSummary,
} from '../services/tesmpMe.js';
import { renderEconomyCard } from '../services/tesmpMeCards.js';

export const ekonomiCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ekonomi')
    .setDescription(
      'TeSMP canlı ekonomi özeti, dolaşımdaki para, shard ve en çok işlem gören eşyaları gösterir.'
    ),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const [totals, summary, market, catalog] = await Promise.all([
        fetchTesmpMeEconomy(),
        fetchTesmpMeSummary(),
        fetchTesmpMeMarket(),
        fetchItemCatalog(),
      ]);

      const imageBuffer = renderEconomyCard(totals, summary, market, catalog.byId);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_ekonomi.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Ekonomiyi Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.me/')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /ekonomi] Hata:', error);
      await interaction.editReply(
        '⚠️ Ekonomi verileri alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderRulesCard } from '../services/botCards.js';
import { fetchTesmpPage } from '../services/tesmp.js';

export const kurallarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('kurallar')
    .setDescription('TeSMP oyun kurallarını Minecraft kartı olarak gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const page = await fetchTesmpPage('oyun-kurallari');
      const imageBuffer = renderRulesCard(page);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_kurallar.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Kuralları Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.net/s/oyun-kurallari')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /kurallar] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyun kuralları alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

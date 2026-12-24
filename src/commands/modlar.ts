import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderModsCard } from '../services/botCards.js';
import { fetchTesmpPost } from '../services/tesmp.js';

export const modlarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('modlar')
    .setDescription('TeSMP yasaklı ve izin verilen modları Minecraft kartı olarak gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const post = await fetchTesmpPost('yasakli-modlar');
      const imageBuffer = renderModsCard(post);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_modlar.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Mod Rehberini Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.net/blog/yasakli-modlar')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /modlar] Hata:', error);
      await interaction.editReply(
        '⚠️ Mod kuralları alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

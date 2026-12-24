import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpPage } from '../services/tesmp.js';

export const kurallarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('kurallar')
    .setDescription('TeSMP oyun kurallarını gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const page = await fetchTesmpPage('oyun-kurallari');
      const content = page.content.trim();
      const description =
        content.length > 4000 ? `${content.slice(0, 3997)}...` : content;

      const embed = new EmbedBuilder()
        .setColor(0xed4245)
        .setTitle(`📜 ${page.title}`)
        .setURL('https://tesmp.net/s/oyun-kurallari')
        .setDescription(description || 'Kurallar metni şu anda boş.')
        .setFooter({ text: 'tesmp.net/s/oyun-kurallari' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Command /kurallar] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyun kuralları alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpPost } from '../services/tesmp.js';

export const modlarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('modlar')
    .setDescription('TeSMP sunucusunda yasaklı ve izin verilen modları gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const post = await fetchTesmpPost('yasakli-modlar');
      const body = post.body.trim();
      const description =
        body.length > 4000 ? `${body.slice(0, 3997)}...` : body;

      const embed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setTitle(`🧩 ${post.title}`)
        .setURL('https://tesmp.net/blog/yasakli-modlar')
        .setDescription(description || 'Mod listesi şu anda boş.')
        .setFooter({ text: 'tesmp.net/blog/yasakli-modlar' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Command /modlar] Hata:', error);
      await interaction.editReply(
        '⚠️ Mod kuralları alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

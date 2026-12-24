import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderPostsCard } from '../services/botCards.js';
import { fetchTesmpPosts } from '../services/tesmp.js';

export const guncellemelerCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('guncellemeler')
    .setDescription('TeSMP son güncelleme notlarını veya blog rehberlerini kart olarak gösterir.')
    .addStringOption((option) =>
      option
        .setName('kategori')
        .setDescription('Listelenecek içerik türü')
        .setRequired(false)
        .addChoices(
          { name: 'Güncelleme Notları', value: 'guncelleme' },
          { name: 'Blog & Rehberler', value: 'blog' }
        )
    )
    .addIntegerOption((option) =>
      option
        .setName('adet')
        .setDescription('Gösterilecek yazı sayısı (1-5)')
        .setMinValue(1)
        .setMaxValue(5)
        .setRequired(false)
    ),

  async execute(interaction) {
    const category =
      (interaction.options.getString('kategori') as 'guncelleme' | 'blog' | null) ??
      'guncelleme';
    const limit = interaction.options.getInteger('adet') ?? 5;

    await interaction.deferReply();

    try {
      const posts = await fetchTesmpPosts(category, limit);

      if (posts.length === 0) {
        await interaction.editReply('📰 Bu kategoride henüz yayınlanmış yazı yok.');
        return;
      }

      const imageBuffer = renderPostsCard(posts, category);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: `tesmp_${category}.png`,
      });

      const basePath = category === 'guncelleme' ? 'guncellemeler' : 'blog';
      const buttons = posts.slice(0, 3).map((post) => {
        const shortLabel =
          post.title.length > 32 ? `${post.title.slice(0, 29)}...` : post.title;
        return new ButtonBuilder()
          .setLabel(shortLabel)
          .setStyle(ButtonStyle.Link)
          .setURL(`https://tesmp.net/${basePath}/${encodeURIComponent(post.slug)}`);
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /guncellemeler] Hata:', error);
      await interaction.editReply(
        '⚠️ Yazılar alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

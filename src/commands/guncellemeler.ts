import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpPosts } from '../services/tesmp.js';

export const guncellemelerCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('guncellemeler')
    .setDescription('TeSMP son güncelleme notlarını veya blog rehberlerini gösterir.')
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

      const isUpdates = category === 'guncelleme';
      const basePath = isUpdates ? 'guncellemeler' : 'blog';

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(
          isUpdates
            ? '📢 TeSMP Son Güncellemeler'
            : '📚 TeSMP Blog & Rehberler'
        )
        .setURL(`https://tesmp.net/${basePath}`)
        .setFooter({ text: 'tesmp.net' })
        .setTimestamp();

      for (const post of posts) {
        const publishedUnix = Math.floor(Date.parse(post.published_at) / 1000);
        const dateTag = Number.isFinite(publishedUnix)
          ? `<t:${publishedUnix}:D>`
          : '';
        const versionBadge = post.version_label ? ` \`${post.version_label}\`` : '';
        const postUrl = `https://tesmp.net/${basePath}/${encodeURIComponent(post.slug)}`;
        const summary =
          post.summary.length > 220
            ? `${post.summary.slice(0, 217)}...`
            : post.summary;

        embed.addFields({
          name: `${post.title}${versionBadge}`,
          value: `${summary}\n${dateTag ? `${dateTag} • ` : ''}[Devamını Oku](${postUrl})`,
          inline: false,
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Command /guncellemeler] Hata:', error);
      await interaction.editReply(
        '⚠️ Yazılar alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

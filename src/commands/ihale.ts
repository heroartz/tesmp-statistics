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
  fetchTesmpMeMarket,
  normalizeSearchTr,
  resolveItemNameTr,
} from '../services/tesmpMe.js';
import { renderAuctionsCard } from '../services/tesmpMeCards.js';

export const ihaleCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ihale')
    .setDescription('TeSMP canlı ihale evi (AH) ilanlarını listeler veya arar.')
    .addStringOption((option) =>
      option
        .setName('ara')
        .setDescription('Eşya adı veya satıcı adı ara (örn: totem, elmas, spawner)')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('sirala')
        .setDescription('Sıralama ölçütü')
        .setRequired(false)
        .addChoices(
          { name: 'En ucuz', value: 'cheap' },
          { name: 'En pahalı', value: 'expensive' },
          { name: 'En yeni', value: 'newest' }
        )
    ),

  async execute(interaction) {
    const query = interaction.options.getString('ara')?.trim() || undefined;
    const sort = interaction.options.getString('sirala') ?? (query ? 'cheap' : 'newest');

    await interaction.deferReply();

    try {
      const [market, catalog] = await Promise.all([
        fetchTesmpMeMarket(),
        fetchItemCatalog(),
      ]);

      let filtered = market.listings;
      if (query) {
        const q = normalizeSearchTr(query);
        filtered = filtered.filter((listing) => {
          const trName = normalizeSearchTr(
            resolveItemNameTr(catalog.byId, listing.key || listing.item)
          );
          const idNorm = normalizeSearchTr(listing.item);
          const sellerNorm = normalizeSearchTr(listing.seller);
          return trName.includes(q) || idNorm.includes(q) || sellerNorm.includes(q);
        });
      }

      const sorted = [...filtered];
      let sortLabel = 'En yeni';
      if (sort === 'cheap') {
        sorted.sort((a, b) => a.price - b.price);
        sortLabel = 'En ucuz';
      } else if (sort === 'expensive') {
        sorted.sort((a, b) => b.price - a.price);
        sortLabel = 'En pahalı';
      } else {
        sorted.sort((a, b) => b.createdAt - a.createdAt);
      }

      const imageBuffer = renderAuctionsCard({
        listings: sorted,
        byId: catalog.byId,
        query,
        sortLabel,
        totalMatched: sorted.length,
      });

      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_ihale.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('İhale Evini Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.me/ihale')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /ihale] Hata:', error);
      await interaction.editReply(
        '⚠️ İhale ilanları alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

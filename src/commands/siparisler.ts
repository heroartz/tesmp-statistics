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
import { renderOrdersCard } from '../services/tesmpMeCards.js';

export const siparislerCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('siparisler')
    .setDescription('TeSMP açık sipariş pazarını listeler veya arar.')
    .addStringOption((option) =>
      option
        .setName('ara')
        .setDescription('Eşya adı veya alıcı adı ara (örn: totem, ladin, elmas)')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('sirala')
        .setDescription('Sıralama ölçütü')
        .setRequired(false)
        .addChoices(
          { name: 'En yüksek birim fiyat', value: 'highest' },
          { name: 'En yeni', value: 'newest' }
        )
    ),

  async execute(interaction) {
    const query = interaction.options.getString('ara')?.trim() || undefined;
    const sort =
      interaction.options.getString('sirala') ?? (query ? 'highest' : 'newest');

    await interaction.deferReply();

    try {
      const [market, catalog] = await Promise.all([
        fetchTesmpMeMarket(),
        fetchItemCatalog(),
      ]);

      let filtered = market.orders;
      if (query) {
        const q = normalizeSearchTr(query);
        filtered = filtered.filter((order) => {
          const trName = normalizeSearchTr(
            resolveItemNameTr(catalog.byId, order.key || order.item)
          );
          const idNorm = normalizeSearchTr(order.item);
          const buyerNorm = normalizeSearchTr(order.buyer);
          return trName.includes(q) || idNorm.includes(q) || buyerNorm.includes(q);
        });
      }

      const sorted = [...filtered];
      let sortLabel = 'En yeni';
      if (sort === 'highest') {
        sorted.sort((a, b) => b.unitPrice - a.unitPrice);
        sortLabel = 'En yüksek birim fiyat';
      } else {
        sorted.sort((a, b) => b.createdAt - a.createdAt);
      }

      const imageBuffer = renderOrdersCard({
        orders: sorted,
        byId: catalog.byId,
        query,
        sortLabel,
        totalMatched: sorted.length,
      });

      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_siparisler.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Siparişleri Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.me/siparisler')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /siparisler] Hata:', error);
      await interaction.editReply(
        '⚠️ Sipariş verileri alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

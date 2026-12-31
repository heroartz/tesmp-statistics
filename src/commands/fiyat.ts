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
  fetchTesmpMeWorth,
  normalizeSearchTr,
  prettifyItemId,
  searchTesmpMeItems,
  type TesmpMeItemInfo,
} from '../services/tesmpMe.js';
import { renderItemPriceCard } from '../services/tesmpMeCards.js';

export const fiyatCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('fiyat')
    .setDescription(
      'Bir eşyanın /sell satış fiyatını, canlı ihale ve açık sipariş fiyatlarını gösterir.'
    )
    .addStringOption((option) =>
      option
        .setName('esya')
        .setDescription('Eşya adı (Türkçe veya Minecraft ID)')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().trim();
    try {
      const matches = await searchTesmpMeItems(focused, 25);
      await interaction.respond(
        matches.map((item) => ({
          name: `${item.nameTr} (${item.id})`.slice(0, 100),
          value: item.id,
        }))
      );
    } catch {
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    const rawQuery = interaction.options.getString('esya', true).trim();
    await interaction.deferReply();

    try {
      const [catalog, worth, market] = await Promise.all([
        fetchItemCatalog(),
        fetchTesmpMeWorth(),
        fetchTesmpMeMarket(),
      ]);

      let item: TesmpMeItemInfo | undefined = catalog.byId.get(
        rawQuery.toLowerCase()
      );

      if (!item) {
        const matches = await searchTesmpMeItems(rawQuery, 1);
        item = matches[0];
      }

      if (!item) {
        const normId = normalizeSearchTr(rawQuery).replace(/\s+/g, '_');
        if (worth[normId] != null) {
          item = {
            id: normId,
            nameTr: prettifyItemId(normId),
            category: 'Eşya',
            stackSize: 64,
          };
        }
      }

      if (!item) {
        await interaction.editReply(
          `❌ **${rawQuery}** adında bir eşya bulunamadı.`
        );
        return;
      }

      const targetId = item.id;
      const worthMinor = worth[targetId] ?? null;
      const itemListings = market.listings.filter(
        (l) => l.item === targetId || l.key.replace(/\*$/, '') === targetId
      );
      const itemOrders = market.orders.filter(
        (o) => o.item === targetId || o.key.replace(/\*$/, '') === targetId
      );

      const imageBuffer = renderItemPriceCard({
        item,
        worthMinor,
        listings: itemListings,
        orders: itemOrders,
      });

      const attachment = new AttachmentBuilder(imageBuffer, {
        name: `tesmp_fiyat_${targetId}.png`,
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Eşyayı Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://tesmp.me/esyalar#${encodeURIComponent(targetId)}`)
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /fiyat] Hata:', error);
      await interaction.editReply(
        '⚠️ Eşya fiyat bilgisi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

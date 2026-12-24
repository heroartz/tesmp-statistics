import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderPurchasesCard } from '../services/botCards.js';
import { fetchTesmpHomeData } from '../services/tesmp.js';

const FILTER_LABELS: Record<string, string | undefined> = {
  all: undefined,
  rank: 'Rütbe',
  key: 'Kasa Anahtarı',
  shard: 'Shard',
};

export const satinalimlarCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('satinalimlar')
    .setDescription('TeSMP mağazasındaki son satın alımları Minecraft kartı olarak gösterir.')
    .addStringOption((option) =>
      option
        .setName('tur')
        .setDescription('Satın alım türüne göre filtrele')
        .setRequired(false)
        .addChoices(
          { name: 'Tümü', value: 'all' },
          { name: 'Rütbe', value: 'rank' },
          { name: 'Kasa Anahtarı', value: 'key' },
          { name: 'Shard', value: 'shard' }
        )
    )
    .addIntegerOption((option) =>
      option
        .setName('adet')
        .setDescription('Gösterilecek kayıt sayısı (1-10)')
        .setMinValue(1)
        .setMaxValue(10)
        .setRequired(false)
    ),

  async execute(interaction) {
    const kindFilter = interaction.options.getString('tur') ?? 'all';
    const limit = interaction.options.getInteger('adet') ?? 10;

    await interaction.deferReply();

    try {
      const home = await fetchTesmpHomeData();
      const filtered =
        kindFilter === 'all'
          ? home.purchases
          : home.purchases.filter((item) => item.kind === kindFilter);

      const items = filtered.slice(0, limit);

      if (items.length === 0) {
        await interaction.editReply(
          '🛒 Seçilen filtreye uygun son satın alım kaydı bulunamadı.'
        );
        return;
      }

      const imageBuffer = await renderPurchasesCard(
        items,
        FILTER_LABELS[kindFilter]
      );
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_satinalimlar.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Mağazaya Git')
          .setStyle(ButtonStyle.Link)
          .setURL('https://market.trduels.com/pages/tesmp')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /satinalimlar] Hata:', error);
      await interaction.editReply(
        '⚠️ Son satın alımlar alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

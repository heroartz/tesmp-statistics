import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderServerStatusCard } from '../services/botCards.js';
import {
  fetchTesmpHomeData,
  fetchTesmpServerStatus,
} from '../services/tesmp.js';

export const sunucuCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('sunucu')
    .setDescription('TeSMP sunucu durumu ve alt sunucu oyuncu dağılımını kart olarak gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    const [statusResult, homeResult] = await Promise.allSettled([
      fetchTesmpServerStatus(),
      fetchTesmpHomeData(),
    ]);

    if (statusResult.status === 'rejected') {
      console.error('[Command /sunucu] Sunucu durumu alınamadı:', statusResult.reason);
      await interaction.editReply(
        '⚠️ TeSMP sunucu durumu şu anda alınamıyor. Lütfen biraz sonra tekrar dene.'
      );
      return;
    }

    const status = statusResult.value;
    const discordStats =
      homeResult.status === 'fulfilled' ? homeResult.value.discord : null;

    const imageBuffer = renderServerStatusCard(status, discordStats);
    const attachment = new AttachmentBuilder(imageBuffer, {
      name: 'tesmp_sunucu.png',
    });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setLabel('tesmp.net')
        .setStyle(ButtonStyle.Link)
        .setURL('https://tesmp.net'),
      new ButtonBuilder()
        .setLabel('Durum Sayfası')
        .setStyle(ButtonStyle.Link)
        .setURL('https://status.tesmp.net')
    );

    await interaction.editReply({
      files: [attachment],
      components: [row],
    });
  },
};

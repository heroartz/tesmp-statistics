import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  TesmpMeApiError,
  fetchTesmpMeTeam,
} from '../services/tesmpMe.js';
import { renderTeamCard } from '../services/tesmpMeCards.js';

export const klanCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('klan')
    .setDescription('TeSMP klan/takım istatistiklerini ve üye listesini gösterir.')
    .addStringOption((option) =>
      option
        .setName('isim')
        .setDescription('Klan / takım adı (örn: CEMIYETCILER, TIER1LER)')
        .setRequired(true)
    ),

  async execute(interaction) {
    const rawName = interaction.options.getString('isim', true).trim();
    await interaction.deferReply();

    try {
      const data = await fetchTesmpMeTeam(rawName);
      if (!data.team && !data.standing) {
        await interaction.editReply(
          `❌ **${rawName}** adında bir klan bulunamadı.`
        );
        return;
      }

      const imageBuffer = await renderTeamCard(data);
      const safeName = data.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: `tesmp_klan_${safeName}.png`,
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Klanı Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://tesmp.me/takim/${encodeURIComponent(data.name)}`)
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      if (error instanceof TesmpMeApiError && error.status === 404) {
        await interaction.editReply(
          `❌ **${rawName}** adında bir klan bulunamadı.`
        );
        return;
      }

      console.error('[Command /klan] Hata:', error);
      await interaction.editReply(
        '⚠️ Klan verisi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

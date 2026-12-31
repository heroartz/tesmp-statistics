import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpMeBounties } from '../services/tesmpMe.js';
import { renderBountiesCard } from '../services/tesmpMeCards.js';

export const bountyCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('bounty')
    .setDescription('TeSMP sunucusundaki aktif bounty (ödül) listesini gösterir.'),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const bounties = await fetchTesmpMeBounties();
      const imageBuffer = await renderBountiesCard(bounties);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'tesmp_bounty.png',
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Bounty Listesini Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.me/siralama#bounty')
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /bounty] Hata:', error);
      await interaction.editReply(
        '⚠️ Bounty listesi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

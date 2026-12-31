import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  fetchTesmpMeLeaderboard,
  type LeaderboardId,
} from '../services/tesmpMe.js';
import { renderLeaderboardCard } from '../services/tesmpMeCards.js';

const BOARD_CHOICES: Array<{ name: string; value: LeaderboardId }> = [
  { name: 'Para (Baltop)', value: 'money' },
  { name: 'Shard', value: 'shard' },
  { name: 'Bounty', value: 'bounty' },
  { name: 'Klanlar (Kill)', value: 'teams' },
  { name: 'Klan Parası', value: 'team_money' },
  { name: 'Oynama Süresi', value: 'playtime_seconds' },
  { name: 'Öldürme (Kill)', value: 'kills' },
  { name: 'Ölüm', value: 'deaths' },
  { name: 'Mob Öldürme', value: 'mobs_killed' },
  { name: 'Kırılan Blok', value: 'blocks_broken' },
  { name: 'Koyulan Blok', value: 'blocks_placed' },
];

export const siralamaCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('siralama')
    .setDescription('TeSMP canlı liderlik sıralamalarını gösterir.')
    .addStringOption((option) =>
      option
        .setName('tur')
        .setDescription('Sıralama kategorisi')
        .setRequired(true)
        .addChoices(...BOARD_CHOICES)
    ),

  async execute(interaction) {
    const board = interaction.options.getString('tur', true) as LeaderboardId;
    await interaction.deferReply();

    try {
      const entries = await fetchTesmpMeLeaderboard(board);
      const imageBuffer = await renderLeaderboardCard(board, entries);
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: `tesmp_siralama_${board}.png`,
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Sıralamayı Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://tesmp.me/siralama#${board}`)
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /siralama] Hata:', error);
      await interaction.editReply(
        '⚠️ Sıralama verisi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

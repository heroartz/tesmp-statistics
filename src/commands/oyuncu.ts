import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderPlayerCard } from '../services/playerCard.js';
import {
  TesmpApiError,
  fetchTesmpPlayerProfile,
  getPlayerProfileUrl,
  searchTesmpPlayers,
} from '../services/tesmp.js';
import { fetchTesmpMePlayer } from '../services/tesmpMe.js';

export const oyuncuCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('oyuncu')
    .setDescription(
      'TeSMP oyuncu profilini ve istatistiklerini Minecraft stilinde resim olarak gösterir.'
    )
    .addStringOption((option) =>
      option
        .setName('isim')
        .setDescription('Minecraft oyuncu adı')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().trim();
    if (!focused) {
      await interaction.respond([]);
      return;
    }

    try {
      const matches = await searchTesmpPlayers(focused);
      await interaction.respond(
        matches.slice(0, 25).map((player) => ({
          name: player.name,
          value: player.name,
        }))
      );
    } catch {
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    const rawName = interaction.options.getString('isim', true);
    await interaction.deferReply();

    try {
      const [profile, meData] = await Promise.all([
        fetchTesmpPlayerProfile(rawName),
        fetchTesmpMePlayer(rawName),
      ]);

      if (meData) {
        if (
          profile.money_minor == null &&
          typeof meData.wealth?.money?.[0] === 'number'
        ) {
          profile.money_minor = meData.wealth.money[0];
        }
        if (
          profile.shards == null &&
          typeof meData.wealth?.shard?.[0] === 'number'
        ) {
          profile.shards = meData.wealth.shard[0];
        }
        if (typeof meData.bounty?.amount === 'number' && meData.bounty.amount > 0) {
          profile.bounty_minor = meData.bounty.amount;
        }
      }

      const imageBuffer = await renderPlayerCard(profile);

      const safeFileName = `${profile.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_stats.png`;
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: safeFileName,
      });

      const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('tesmp.net Profili')
          .setStyle(ButtonStyle.Link)
          .setURL(getPlayerProfileUrl(profile.name)),
        new ButtonBuilder()
          .setLabel('tesmp.me Profili')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://tesmp.me/oyuncu/${encodeURIComponent(profile.name)}`)
      );

      await interaction.editReply({
        files: [attachment],
        components: [actionRow],
      });
    } catch (error) {
      if (error instanceof TesmpApiError) {
        if (error.status === 404) {
          await interaction.editReply(
            `❌ **${rawName}** adında bir TeSMP oyuncusu bulunamadı.`
          );
          return;
        }
        if (error.status === 400) {
          await interaction.editReply(`⚠️ ${error.message}`);
          return;
        }
      }

      console.error('[Command /oyuncu] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyuncu kartı oluşturulurken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

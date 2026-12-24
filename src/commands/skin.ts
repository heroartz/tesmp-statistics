import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderSkinCard } from '../services/playerCard.js';
import {
  fetchTesmpPlayerProfile,
  getPlayerBodyUrl,
  getPlayerHeadUrl,
  getPlayerProfileUrl,
  isValidPlayerName,
  normalizePlayerName,
  searchTesmpPlayers,
} from '../services/tesmp.js';

export const skinCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('skin')
    .setDescription('Bir TeSMP oyuncusunun podyum üzerinde 3D karakter veya kafa görselini gösterir.')
    .addStringOption((option) =>
      option
        .setName('isim')
        .setDescription('Minecraft oyuncu adı')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addStringOption((option) =>
      option
        .setName('gorunum')
        .setDescription('Görünüm türü')
        .setRequired(false)
        .addChoices(
          { name: 'Tam Vücut (3D Podyum)', value: 'body' },
          { name: 'Kafa (3D)', value: 'head' }
        )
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
    const view =
      (interaction.options.getString('gorunum') as 'body' | 'head' | null) ??
      'body';
    const name = normalizePlayerName(rawName);

    if (!isValidPlayerName(name)) {
      await interaction.reply({
        content:
          '⚠️ Geçersiz oyuncu adı. Minecraft kullanıcı adları 1-16 karakter olmalıdır.',
      });
      return;
    }

    await interaction.deferReply();

    try {
      const profile = await fetchTesmpPlayerProfile(name).catch(() => null);
      const imageBuffer = await renderSkinCard(
        profile?.name ?? name,
        view,
        profile?.rank ?? null
      );

      const safeFileName = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}_skin.png`;
      const attachment = new AttachmentBuilder(imageBuffer, {
        name: safeFileName,
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Profili Aç')
          .setStyle(ButtonStyle.Link)
          .setURL(getPlayerProfileUrl(profile?.name ?? name)),
        new ButtonBuilder()
          .setLabel('Tam Vücut PNG')
          .setStyle(ButtonStyle.Link)
          .setURL(getPlayerBodyUrl(profile?.name ?? name, 256)),
        new ButtonBuilder()
          .setLabel('3D Kafa PNG')
          .setStyle(ButtonStyle.Link)
          .setURL(getPlayerHeadUrl(profile?.name ?? name, 256))
      );

      await interaction.editReply({
        files: [attachment],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /skin] Hata:', error);
      await interaction.editReply(
        '⚠️ Skin görseli oluşturulurken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};

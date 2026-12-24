import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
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
    .setDescription('Bir TeSMP oyuncusunun 3D karakter veya kafa görselini gösterir.')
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
          { name: 'Tam Vücut (3D)', value: 'body' },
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
    const view = interaction.options.getString('gorunum') ?? 'body';
    const name = normalizePlayerName(rawName);

    if (!isValidPlayerName(name)) {
      await interaction.reply({
        content:
          '⚠️ Geçersiz oyuncu adı. Minecraft kullanıcı adları 1-16 karakter olmalıdır.',
      });
      return;
    }

    const imageUrl =
      view === 'head'
        ? getPlayerHeadUrl(name, 256)
        : getPlayerBodyUrl(name, 256);
    const profileUrl = getPlayerProfileUrl(name);

    const embed = new EmbedBuilder()
      .setColor(0xffd23f)
      .setTitle(`🧍 ${name} — ${view === 'head' ? '3D Kafa' : '3D Skin'}`)
      .setURL(profileUrl)
      .setImage(imageUrl)
      .setDescription(
        `[Oyuncu Profili](${profileUrl}) • [Tam Vücut](${getPlayerBodyUrl(name, 256)}) • [3D Kafa](${getPlayerHeadUrl(name, 256)})`
      )
      .setFooter({ text: 'tesmp.net' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};

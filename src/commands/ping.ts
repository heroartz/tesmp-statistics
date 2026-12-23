import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';

export const pingCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Botun ve Discord API gecikmesini gösterir.'),

  async execute(interaction) {
    const response = await interaction.reply({
      content: 'Gecikme ölçülüyor...',
      withResponse: true,
    });

    const sentTimestamp =
      response.resource?.message?.createdTimestamp ?? Date.now();
    const botLatency = Math.max(0, sentTimestamp - interaction.createdTimestamp);
    const apiLatency = Math.round(interaction.client.ws.ping);

    const embed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle('🏓 Pong!')
      .addFields(
        {
          name: 'Bot Gecikmesi',
          value: `\`${botLatency} ms\``,
          inline: true,
        },
        {
          name: 'Discord API (WS)',
          value: apiLatency >= 0 ? `\`${apiLatency} ms\`` : '`Ölçülüyor...`',
          inline: true,
        }
      )
      .setTimestamp();

    await interaction.editReply({
      content: '',
      embeds: [embed],
    });
  },
};

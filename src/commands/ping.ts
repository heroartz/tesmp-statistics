import { AttachmentBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { renderPingCard } from '../services/botCards.js';

export const pingCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Botun ve Discord API gecikmesini Minecraft kartı olarak gösterir.'),

  async execute(interaction) {
    const response = await interaction.reply({
      content: 'Gecikme ölçülüyor...',
      withResponse: true,
    });

    const sentTimestamp =
      response.resource?.message?.createdTimestamp ?? Date.now();
    const botLatency = Math.max(0, sentTimestamp - interaction.createdTimestamp);
    const apiLatency = Math.round(interaction.client.ws.ping);

    const imageBuffer = renderPingCard(botLatency, apiLatency);
    const attachment = new AttachmentBuilder(imageBuffer, {
      name: 'tesmp_ping.png',
    });

    await interaction.editReply({
      content: '',
      files: [attachment],
    });
  },
};

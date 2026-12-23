import { Collection } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { pingCommand } from './ping.js';

export const commandList: SlashCommand[] = [
  pingCommand,
  // İleride eklenecek yeni komutlar buraya eklenebilir.
];

export const commands = new Collection<string, SlashCommand>(
  commandList.map((command) => [command.data.name, command])
);

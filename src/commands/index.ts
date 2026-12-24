import { Collection } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { guncellemelerCommand } from './guncellemeler.js';
import { kurallarCommand } from './kurallar.js';
import { marketCommand } from './market.js';
import { modlarCommand } from './modlar.js';
import { oyuncuCommand } from './oyuncu.js';
import { oyunkomutlariCommand } from './oyunkomutlari.js';
import { pingCommand } from './ping.js';
import { satinalimlarCommand } from './satinalimlar.js';
import { skinCommand } from './skin.js';
import { sunucuCommand } from './sunucu.js';
import { wrappedCommand } from './wrapped.js';

export const commandList: SlashCommand[] = [
  pingCommand,
  oyuncuCommand,
  sunucuCommand,
  satinalimlarCommand,
  marketCommand,
  guncellemelerCommand,
  kurallarCommand,
  modlarCommand,
  oyunkomutlariCommand,
  skinCommand,
  wrappedCommand,
];

export const commands = new Collection<string, SlashCommand>(
  commandList.map((command) => [command.data.name, command])
);

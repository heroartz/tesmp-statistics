import { Collection } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { bountyCommand } from './bounty.js';
import { ekonomiCommand } from './ekonomi.js';
import { fiyatCommand } from './fiyat.js';
import { guncellemelerCommand } from './guncellemeler.js';
import { ihaleCommand } from './ihale.js';
import { klanCommand } from './klan.js';
import { kurallarCommand } from './kurallar.js';
import { marketCommand } from './market.js';
import { modlarCommand } from './modlar.js';
import { oyuncuCommand } from './oyuncu.js';
import { oyunkomutlariCommand } from './oyunkomutlari.js';
import { pingCommand } from './ping.js';
import { satinalimlarCommand } from './satinalimlar.js';
import { siparislerCommand } from './siparisler.js';
import { siralamaCommand } from './siralama.js';
import { skinCommand } from './skin.js';
import { sunucuCommand } from './sunucu.js';
import { wrappedCommand } from './wrapped.js';

export const commandList: SlashCommand[] = [
  pingCommand,
  oyuncuCommand,
  sunucuCommand,
  bountyCommand,
  siralamaCommand,
  klanCommand,
  ekonomiCommand,
  ihaleCommand,
  siparislerCommand,
  fiyatCommand,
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

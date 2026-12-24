import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  type Interaction,
} from 'discord.js';
import { loadConfig } from './config.js';
import { commandList, commands } from './commands/index.js';
import {
  startStatusUpdater,
  type StatusUpdaterHandle,
} from './tasks/statusUpdater.js';

const config = loadConfig();

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

let statusUpdater: StatusUpdaterHandle | null = null;

async function registerCommands(readyClient: Client<true>): Promise<void> {
  const payload = commandList.map((cmd) => cmd.data.toJSON());

  if (config.discordGuildId) {
    const guild = await readyClient.guilds.fetch(config.discordGuildId);
    await guild.commands.set(payload);
    console.log(
      `[Commands] ${payload.length} komut "${guild.name}" (${guild.id}) sunucusuna kaydedildi.`
    );
  } else {
    await readyClient.application.commands.set(payload);
    console.log(`[Commands] ${payload.length} komut global olarak kaydedildi.`);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[Bot] ${readyClient.user.tag} olarak giriş yapıldı.`);

  try {
    await registerCommands(readyClient);
  } catch (error) {
    console.error('[Commands] Slash komutları kaydedilirken hata oluştu:', error);
  }

  statusUpdater = startStatusUpdater(
    readyClient,
    config.mcServerHost,
    config.statusUpdateIntervalMs
  );
});

client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (interaction.isAutocomplete()) {
    const command = commands.get(interaction.commandName);
    if (!command?.autocomplete) return;

    try {
      await command.autocomplete(interaction);
    } catch (error) {
      console.error(
        `[Autocomplete] /${interaction.commandName} çalıştırılırken hata:`,
        error
      );
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`[Commands] /${interaction.commandName} çalıştırılırken hata:`, error);

    const errorMessage = 'Komut çalıştırılırken beklenmeyen bir hata oluştu.';
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: errorMessage,
        flags: MessageFlags.Ephemeral,
      });
    } else {
      await interaction.reply({
        content: errorMessage,
        flags: MessageFlags.Ephemeral,
      });
    }
  }
});

function shutdown(signal: string): void {
  console.log(`[Bot] ${signal} sinyali alındı, kapatılıyor...`);
  statusUpdater?.stop();
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

await client.login(config.discordToken);

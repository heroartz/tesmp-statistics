import 'dotenv/config';

export interface BotConfig {
  discordToken: string;
  discordGuildId?: string;
  mcServerHost: string;
  statusUpdateIntervalMs: number;
}

function parseIntervalMs(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 15_000) {
    console.warn(
      `[Config] STATUS_UPDATE_INTERVAL_MS geçersiz veya 15000ms altında (${raw}), varsayılan (${fallback}ms) kullanılıyor.`
    );
    return fallback;
  }
  return Math.floor(parsed);
}

export function loadConfig(): BotConfig {
  const discordToken = process.env.DISCORD_TOKEN?.trim();
  if (!discordToken) {
    throw new Error(
      'DISCORD_TOKEN ortam değişkeni tanımlı değil. Lütfen .env.example dosyasını .env olarak kopyalayıp token ekleyin.'
    );
  }

  const discordGuildId = process.env.DISCORD_GUILD_ID?.trim() || undefined;
  const mcServerHost = process.env.MC_SERVER_HOST?.trim() || 'tesmp.net';
  const statusUpdateIntervalMs = parseIntervalMs(
    process.env.STATUS_UPDATE_INTERVAL_MS,
    60_000
  );

  return {
    discordToken,
    discordGuildId,
    mcServerHost,
    statusUpdateIntervalMs,
  };
}

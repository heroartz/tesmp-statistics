export interface MinecraftServerStatus {
  online: boolean;
  host: string;
  playersOnline: number;
  playersMax: number;
  version?: string;
  source: 'mcstatus.io' | 'mcsrvstat.us';
}

interface McStatusIoResponse {
  online: boolean;
  players?: {
    online?: number;
    max?: number;
  };
  version?: {
    name_clean?: string;
  };
}

interface McSrvStatResponse {
  online: boolean;
  players?: {
    online?: number;
    max?: number;
  };
  version?: string;
}

const REQUEST_TIMEOUT_MS = 8_000;

async function fetchJsonWithTimeout<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'tesmp-statistics-bot/1.0',
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromMcStatusIo(host: string): Promise<MinecraftServerStatus> {
  const data = await fetchJsonWithTimeout<McStatusIoResponse>(
    `https://api.mcstatus.io/v2/status/java/${encodeURIComponent(host)}`
  );

  return {
    online: Boolean(data.online),
    host,
    playersOnline: data.players?.online ?? 0,
    playersMax: data.players?.max ?? 0,
    version: data.version?.name_clean,
    source: 'mcstatus.io',
  };
}

async function fetchFromMcSrvStat(host: string): Promise<MinecraftServerStatus> {
  const data = await fetchJsonWithTimeout<McSrvStatResponse>(
    `https://api.mcsrvstat.us/3/${encodeURIComponent(host)}`
  );

  return {
    online: Boolean(data.online),
    host,
    playersOnline: data.players?.online ?? 0,
    playersMax: data.players?.max ?? 0,
    version: data.version,
    source: 'mcsrvstat.us',
  };
}

/**
 * Fetches live player count and online status for a Java Minecraft server.
 * Uses mcstatus.io as primary source and falls back to mcsrvstat.us on failure.
 */
export async function fetchMinecraftServerStatus(
  host: string
): Promise<MinecraftServerStatus> {
  try {
    return await fetchFromMcStatusIo(host);
  } catch (primaryError) {
    console.warn(
      `[Minecraft] mcstatus.io isteği başarısız, yedek API deneniyor:`,
      primaryError instanceof Error ? primaryError.message : primaryError
    );

    return await fetchFromMcSrvStat(host);
  }
}

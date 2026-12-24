import { fetchTesmpServerStatus } from './tesmp.js';

export interface MinecraftServerStatus {
  online: boolean;
  host: string;
  playersOnline: number;
  playersMax: number;
  version?: string;
  source: 'tesmp.net' | 'mcstatus.io' | 'mcsrvstat.us';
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

function isTesmpHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === 'tesmp.net' || normalized === 'play.tesmp.net';
}

/**
 * Fetches live player count and online status for a Java Minecraft server.
 * For tesmp.net, uses the official /api/v1/server-status endpoint first,
 * falling back to mcstatus.io and mcsrvstat.us on error.
 */
export async function fetchMinecraftServerStatus(
  host: string
): Promise<MinecraftServerStatus> {
  if (isTesmpHost(host)) {
    try {
      const status = await fetchTesmpServerStatus();
      return {
        online: status.live,
        host,
        playersOnline: status.online,
        playersMax: 0,
        version: status.java_version,
        source: 'tesmp.net',
      };
    } catch (tesmpError) {
      console.warn(
        '[Minecraft] tesmp.net API isteği başarısız, mcstatus.io deneniyor:',
        tesmpError instanceof Error ? tesmpError.message : tesmpError
      );
    }
  }

  try {
    return await fetchFromMcStatusIo(host);
  } catch (primaryError) {
    console.warn(
      '[Minecraft] mcstatus.io isteği başarısız, yedek API deneniyor:',
      primaryError instanceof Error ? primaryError.message : primaryError
    );

    return await fetchFromMcSrvStat(host);
  }
}

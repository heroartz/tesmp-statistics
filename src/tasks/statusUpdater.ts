import { ActivityType, type Client } from 'discord.js';
import { fetchMinecraftServerStatus } from '../services/minecraft.js';

export interface StatusUpdaterHandle {
  stop: () => void;
  refreshNow: () => Promise<void>;
}

export function startStatusUpdater(
  client: Client,
  host: string,
  intervalMs: number
): StatusUpdaterHandle {
  let isUpdating = false;
  let lastRenderedState: string | null = null;

  const updateStatus = async (): Promise<void> => {
    if (isUpdating || !client.user) return;
    isUpdating = true;

    try {
      const status = await fetchMinecraftServerStatus(host);
      const activityName = status.online
        ? `${status.playersOnline.toLocaleString('tr-TR')} oyuncu • ${host}`
        : `${host} • Çevrimdışı`;

      const presenceStatus = status.online ? 'online' : 'dnd';
      const stateKey = `${presenceStatus}:${activityName}`;

      if (stateKey !== lastRenderedState) {
        client.user.setPresence({
          status: presenceStatus,
          activities: [
            {
              name: activityName,
              type: ActivityType.Watching,
            },
          ],
        });
        lastRenderedState = stateKey;
        console.log(`[Status] Güncellendi (${status.source}): ${activityName}`);
      }
    } catch (error) {
      console.error(
        `[Status] ${host} durumu alınırken hata oluştu:`,
        error instanceof Error ? error.message : error
      );
    } finally {
      isUpdating = false;
    }
  };

  void updateStatus();
  const timer = setInterval(() => {
    void updateStatus();
  }, intervalMs);

  return {
    stop: () => clearInterval(timer),
    refreshNow: updateStatus,
  };
}

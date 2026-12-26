import { DEFAULT_SERVER_HOST } from '../../constants/markets';
import { loadPersistedPreferences } from '../storage/persistence';
import { createIngestionBuffer } from '../../store/ingestionBuffer';
import { useMarketStore } from '../../store/marketStore';
import { wsManager } from './WSManager';

export const ingestionBuffer = createIngestionBuffer(wsManager);

let isStarted = false;

/**
 * Bootstraps persisted preferences, ingestion coalescing buffer, and singleton WSManager.
 * Returns a cleanup function for root unmount.
 */
export async function startMarketRuntime(): Promise<void> {
  if (isStarted) return;
  isStarted = true;

  const prefs = await loadPersistedPreferences();
  useMarketStore.getState().hydratePreferences(prefs);

  ingestionBuffer.start();
  wsManager.start(prefs.serverHost || DEFAULT_SERVER_HOST, {
    onStatusChange: (status, attempt) => {
      useMarketStore.getState().setConnectionState(status, attempt);
    },
    onRawMessage: (raw) => {
      ingestionBuffer.ingestRaw(raw);
    },
    onChannelReleased: (channel, symbol) => {
      const preserveStore = symbol === useMarketStore.getState().selectedSymbol;
      ingestionBuffer.releaseChannel(channel, symbol, preserveStore);
    },
    onReconnected: () => {
      ingestionBuffer.markReconnected();
    },
  });
}

export function stopMarketRuntime(): void {
  if (!isStarted) return;
  isStarted = false;
  ingestionBuffer.stop();
  wsManager.destroy();
}

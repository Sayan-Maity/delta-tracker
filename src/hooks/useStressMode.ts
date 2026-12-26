import { useCallback, useState } from 'react';
import { STRESS_PRESETS } from '../constants/markets';
import { fetchServerIntervals, updateServerIntervals } from '../services/api/intervalsApi';
import { wsManager } from '../services/ws/WSManager';
import { useMarketStore } from '../store/marketStore';
import { StressPresetKey } from '../types/settings';

export interface StressModeControls {
  activePreset: StressPresetKey;
  serverHost: string;
  isUpdating: boolean;
  apiError: string | null;
  refreshIntervals: () => Promise<void>;
  applyPreset: (preset: StressPresetKey) => Promise<void>;
  updateHost: (nextHost: string) => void;
}

/**
 * Manages Test Zone stream-frequency presets (`GET` / `POST /intervals`) and mock server host overrides.
 * Only subscribes to `activePreset` and `serverHost`; store actions are read via `getState()`.
 *
 * @returns Active preset, current host, request status/error, and update callbacks.
 */
export function useStressMode(): StressModeControls {
  const activePreset = useMarketStore((state) => state.activePreset);
  const serverHost = useMarketStore((state) => state.serverHost);

  const [isUpdating, setIsUpdating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const refreshIntervals = useCallback(async () => {
    try {
      setApiError(null);
      await fetchServerIntervals(serverHost);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to reach config API (:3000)');
    }
  }, [serverHost]);

  const applyPreset = useCallback(
    async (preset: StressPresetKey) => {
      setIsUpdating(true);
      setApiError(null);
      try {
        await updateServerIntervals(serverHost, STRESS_PRESETS[preset].intervals);
        useMarketStore.getState().setActivePreset(preset);
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'Failed to update server intervals');
      } finally {
        setIsUpdating(false);
      }
    },
    [serverHost]
  );

  const updateHost = useCallback((nextHost: string) => {
    useMarketStore.getState().setServerHost(nextHost);
    wsManager.setHost(nextHost);
  }, []);

  return {
    activePreset,
    serverHost,
    isUpdating,
    apiError,
    refreshIntervals,
    applyPreset,
    updateHost,
  };
}

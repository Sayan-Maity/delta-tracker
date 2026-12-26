import { useCallback } from 'react';
import { wsManager } from '../services/ws/WSManager';
import { useMarketStore } from '../store/marketStore';
import { ConnectionStatus } from '../types/ws';

export interface ConnectionInfo {
  status: ConnectionStatus;
  reconnectAttempt: number;
  retryConnection: () => Promise<{ connectedAttempted: boolean; offline: boolean }>;
}

/**
 * Subscribes to WebSocket connection lifecycle state without triggering per-tick re-renders.
 *
 * @returns Current connection `status`, `reconnectAttempt`, and `retryConnection` trigger.
 */
export function useConnectionInfo(): ConnectionInfo {
  const status = useMarketStore((state) => state.connectionStatus);
  const reconnectAttempt = useMarketStore((state) => state.reconnectAttempt);

  const retryConnection = useCallback(() => wsManager.retryNow(), []);

  return {
    status,
    reconnectAttempt,
    retryConnection,
  };
}

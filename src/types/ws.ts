import { WS_CHANNELS } from '../constants/markets';
import { SymbolCode } from './market';

export type ChannelName =
  typeof WS_CHANNELS.TICKER | typeof WS_CHANNELS.ORDERBOOK | typeof WS_CHANNELS.TRADES;

export type SubscriptionKey = `${ChannelName}:${SymbolCode}`;

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface RawTickerMessage {
  type: typeof WS_CHANNELS.TICKER;
  symbol: SymbolCode;
  close: number;
  open: number;
  high: number;
  low: number;
  mark_price: string;
  spot_price: string;
  volume: number;
  turnover_usd: number;
  funding_rate: string;
  mark_change_24h: string;
  ltp_change_24h: string;
  leverage?: number;
  description?: string;
  timestamp: number;
}

export interface RawOrderbookMessage {
  type: typeof WS_CHANNELS.ORDERBOOK;
  symbol: SymbolCode;
  bids: [string, string][];
  asks: [string, string][];
  timestamp: number;
}

export interface RawTradeMessage {
  type: typeof WS_CHANNELS.TRADES;
  symbol: SymbolCode;
  price: string;
  size: number;
  buyer_role: 'maker' | 'taker';
  seller_role: 'maker' | 'taker';
  timestamp: number;
}

interface ServerSubscriptionsAck {
  type: typeof WS_CHANNELS.SUBSCRIPTIONS;
  payload: {
    channels: {
      name: ChannelName;
      symbols: SymbolCode[];
    }[];
  };
}

export type ServerMessage =
  RawTickerMessage | RawOrderbookMessage | RawTradeMessage | ServerSubscriptionsAck;

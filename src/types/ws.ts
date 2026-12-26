import { SymbolCode } from './market';

export type ChannelName = 'v2/ticker' | 'l2_orderbook' | 'all_trades';

export type SubscriptionKey = `${ChannelName}:${SymbolCode}`;

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface RawTickerMessage {
  type: 'v2/ticker';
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
  type: 'l2_orderbook';
  symbol: SymbolCode;
  bids: [string, string][];
  asks: [string, string][];
  timestamp: number;
}

export interface RawTradeMessage {
  type: 'all_trades';
  symbol: SymbolCode;
  price: string;
  size: number;
  buyer_role: 'maker' | 'taker';
  seller_role: 'maker' | 'taker';
  timestamp: number;
}

export interface ServerSubscriptionsAck {
  type: 'subscriptions';
  payload: {
    channels: {
      name: ChannelName;
      symbols: SymbolCode[];
    }[];
  };
}

export type ServerMessage =
  RawTickerMessage | RawOrderbookMessage | RawTradeMessage | ServerSubscriptionsAck;

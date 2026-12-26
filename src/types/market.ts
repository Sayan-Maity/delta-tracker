export type SymbolCode = 'BTCUSD' | 'ETHUSD' | 'XRPUSD' | 'SOLUSD' | 'PAXGUSD' | 'DOGEUSD';

export type TakerSide = 'B' | 'S';
export type TickDirection = 'up' | 'down' | 'flat';

export interface SymbolMeta {
  symbol: SymbolCode;
  baseAsset: string;
  description: string;
  precision: number;
  leverage: number;
}

export interface TickerData {
  symbol: SymbolCode;
  lastPrice: number;
  markPrice: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  turnoverUsd: number;
  fundingRate: number;
  change24hPct: number;
  leverage: number;
  description: string;
  timestampMs: number;
  tickDirection: TickDirection;
}

export interface OrderbookLevel {
  price: number;
  priceFormatted: string;
  size: number;
  cumulativeSize: number;
  depthRatio: number;
}

export interface OrderbookSnapshot {
  symbol: SymbolCode;
  bids: OrderbookLevel[];
  asks: OrderbookLevel[];
  spread: number;
  spreadPct: number;
  midPrice: number;
  timestampMs: number;
}

export interface TradeItem {
  id: string;
  symbol: SymbolCode;
  price: number;
  priceFormatted: string;
  size: number;
  sizeFormatted: string;
  timeFormatted: string;
  takerSide: TakerSide;
  tickDirection: TickDirection;
  timestampMs: number;
  isNew: boolean;
}

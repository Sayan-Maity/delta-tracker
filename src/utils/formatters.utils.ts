import { SYMBOL_MAP } from '../constants/markets';
import { SymbolCode } from '../types/market';

/**
 * Formats a numeric price using either a symbol's configured decimal precision or an explicit precision.
 *
 * @param value - Raw numeric price to format.
 * @param symbolOrPrecision - Contract symbol code or explicit number of decimal places.
 * @returns Fixed-decimal price string, or `'—'` when `value` is not finite.
 */
export function formatPrice(value: number, symbolOrPrecision: SymbolCode | number): string {
  const precision =
    typeof symbolOrPrecision === 'number'
      ? symbolOrPrecision
      : (SYMBOL_MAP[symbolOrPrecision]?.precision ?? 2);
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(precision);
}

/**
 * Formats a numeric price with a leading USD currency symbol (e.g., `$62415.5`).
 *
 * @param value - Raw numeric price to format.
 * @param symbol - Contract symbol code whose decimal precision is applied.
 * @returns Dollar-prefixed price string, or `'—'` when `value` is not finite.
 */
export function formatUsdPrice(value: number, symbol: SymbolCode): string {
  if (!Number.isFinite(value)) return '—';
  return `$${formatPrice(value, symbol)}`;
}

/**
 * Formats a 24-hour percentage change with an explicit `+` sign for positive moves.
 *
 * @param value - Percentage change value (e.g., `2.96` or `-0.47`).
 * @returns Signed two-decimal percentage string (e.g., `'+2.96%'`), or `'0.00%'` if non-finite.
 */
export function formatPercentChange(value: number): string {
  if (!Number.isFinite(value)) return '0.00%';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(2)}%`;
}

/**
 * Formats large USD turnover/volume figures into compact human-readable suffixes (`B`, `M`, `K`).
 *
 * @param value - Raw USD turnover value.
 * @returns Compact dollar string (e.g., `'$1.20B'`, `'$62.53M'`, `'$840.0K'`), or `'$0'` if non-positive/non-finite.
 */
export function formatCompactUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

/**
 * Formats orderbook or trade quantities concisely, keeping integer sizes exact and scaling large values (`K`, `M`).
 *
 * @param value - Raw asset quantity or contract count.
 * @returns Formatted size string (`'0'` if non-finite, grouped integer if whole, or trimmed decimal).
 */
export function formatCompactSize(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  if (Number.isInteger(value)) return value.toLocaleString('en-US');
  if (value >= 100) return value.toFixed(1);
  return value.toFixed(3);
}

/**
 * Converts a decimal funding rate (e.g., `0.0001`) into a signed four-decimal percentage string.
 *
 * @param rate - Raw funding rate expressed as a decimal fraction.
 * @returns Signed percentage string (e.g., `'+0.0100%'`), or `'0.0000%'` if non-finite.
 */
export function formatFundingRate(rate: number): string {
  if (!Number.isFinite(rate)) return '0.0000%';
  const pct = rate * 100;
  const prefix = pct > 0 ? '+' : '';
  return `${prefix}${pct.toFixed(4)}%`;
}

/**
 * Formats a millisecond Unix epoch timestamp into zero-padded local `HH:MM:SS` wall time.
 *
 * @param timestampMs - Unix epoch timestamp in milliseconds.
 * @returns Local time string formatted as `HH:MM:SS`.
 */
export function formatTimeHms(timestampMs: number): string {
  const date = new Date(timestampMs);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Converts a mock server microsecond timestamp to whole milliseconds.
 *
 * @param timestampUs - Unix epoch timestamp in microseconds.
 * @returns Truncated timestamp in milliseconds.
 */
export function usToMs(timestampUs: number): number {
  return Math.floor(timestampUs / 1000);
}

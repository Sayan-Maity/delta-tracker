import { buildHttpBaseUrl } from '../../constants/markets';
import { ChannelIntervalRange, IntervalsConfig } from '../../types/settings';
import { isJsonObject, JsonValue } from '../../utils/json.utils';

const REQUEST_TIMEOUT_MS = 4000;

function parseRange(value: JsonValue | undefined): ChannelIntervalRange | null {
  if (!value || !isJsonObject(value)) return null;
  if (typeof value.min !== 'number' || typeof value.max !== 'number') return null;
  return { min: value.min, max: value.max };
}

function parseIntervalsConfig(value: JsonValue, url: string): IntervalsConfig {
  if (!isJsonObject(value)) {
    throw new Error(`Invalid intervals payload from ${url}`);
  }
  const allTrades = parseRange(value.all_trades);
  const l2Orderbook = parseRange(value.l2_orderbook);
  const ticker = parseRange(value['v2/ticker']);
  const candlestick = parseRange(value.candlestick);
  if (!allTrades || !l2Orderbook || !ticker) {
    throw new Error(`Incomplete intervals payload from ${url}`);
  }
  return {
    all_trades: allTrades,
    l2_orderbook: l2Orderbook,
    'v2/ticker': ticker,
    ...(candlestick ? { candlestick } : {}),
  };
}

async function requestIntervals(url: string, init?: RequestInit): Promise<IntervalsConfig> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${url}`);
    }
    const payload = (await response.json()) as JsonValue;
    return parseIntervalsConfig(payload, url);
  } finally {
    clearTimeout(timeout);
  }
}

/** Fetches current mock server streaming intervals from GET /intervals. */
export async function fetchServerIntervals(host: string): Promise<IntervalsConfig> {
  return requestIntervals(`${buildHttpBaseUrl(host)}/intervals`);
}

/** Updates one or more channel streaming intervals via POST /intervals. */
export async function updateServerIntervals(
  host: string,
  updates: Partial<Record<keyof IntervalsConfig, ChannelIntervalRange>>
): Promise<IntervalsConfig> {
  return requestIntervals(`${buildHttpBaseUrl(host)}/intervals`, {
    method: 'POST',
    body: JSON.stringify(updates),
  });
}

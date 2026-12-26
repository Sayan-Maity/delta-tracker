import { buildHttpBaseUrl, WS_CHANNELS } from '../../constants/markets';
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
  const allTrades = parseRange(value[WS_CHANNELS.TRADES]);
  const l2Orderbook = parseRange(value[WS_CHANNELS.ORDERBOOK]);
  const ticker = parseRange(value[WS_CHANNELS.TICKER]);
  const candlestick = parseRange(value.candlestick);
  if (!allTrades || !l2Orderbook || !ticker) {
    throw new Error(`Incomplete intervals payload from ${url}`);
  }
  return {
    [WS_CHANNELS.TRADES]: allTrades,
    [WS_CHANNELS.ORDERBOOK]: l2Orderbook,
    [WS_CHANNELS.TICKER]: ticker,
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

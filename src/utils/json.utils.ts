export type JsonPrimitive = string | number | boolean | null;

export interface JsonObject {
  [key: string]: JsonValue;
}

export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Runtime type guard narrowing a parsed JSON value to a plain object map. */
export function isJsonObject(value: JsonValue): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parses raw JSON into a strictly typed `JsonValue` union. */
export function parseJsonValue(rawText: string): JsonValue {
  return JSON.parse(rawText) as JsonValue;
}

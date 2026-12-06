const WINDOW_MS = 60_000;
const LIMIT = 60;

const buckets = globalThis as typeof globalThis & { __taliBotRate?: Map<string, number[]> };

function hits(): Map<string, number[]> {
  if (!buckets.__taliBotRate) buckets.__taliBotRate = new Map();
  return buckets.__taliBotRate;
}

/** True when the key may proceed. 60 requests per minute, per process. */
export function allowBotRequest(keyId: string, now = Date.now()): boolean {
  const recent = (hits().get(keyId) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits().set(keyId, recent);
    return false;
  }
  recent.push(now);
  hits().set(keyId, recent);
  return true;
}

export function resetBotRateLimit() {
  hits().clear();
}

export const BOT_RATE_LIMIT = LIMIT;

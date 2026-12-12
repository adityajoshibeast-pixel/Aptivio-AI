interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

export function readOpportunityCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function writeOpportunityCache<T>(key: string, value: T, ttlSeconds: number): T {
  cache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  return value;
}

import { get, set, del } from 'idb-keyval';

interface CachedEnvelope<T> {
  data: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes for metadata

export async function getCachedMetadata<T>(key: string): Promise<T | null> {
  try {
    const entry = await get<CachedEnvelope<T>>(`animestudio:${key}`);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      await del(`animestudio:${key}`);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

export async function setCachedMetadata<T>(
  key: string,
  data: T,
  ttlMs = DEFAULT_TTL_MS,
): Promise<void> {
  try {
    await set(`animestudio:${key}`, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  } catch {
    // IndexedDB may be disabled in private browsing; fail silently
  }
}

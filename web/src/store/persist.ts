/**
 * Small, safe browser storage for per-teacher conveniences (speed, replays).
 * Storage can be missing or full (private windows, quotas); the board then
 * simply starts fresh.
 */
export function load<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return fallback;
    const v: unknown = JSON.parse(raw);
    return valid(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

/** Save; returns false when storage refused (e.g. full). */
export function save(key: string, value: unknown): boolean {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

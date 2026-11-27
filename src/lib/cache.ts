type Entry = { value: unknown; expires_at: number | null };

const store = new Map<string, Entry>();

function defaultTimeoutSeconds(): number {
  const raw = process.env.CACHE_DEFAULT_TIMEOUT;
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isNaN(parsed) ? 86400 : parsed;
}

export const cache = {
  get<T = unknown>(key: string): T | undefined {
    const entry = store.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expires_at !== null && Date.now() > entry.expires_at) {
      store.delete(key);
      return undefined;
    }
    return entry.value as T;
  },

  set(key: string, value: unknown, timeout?: number | null): void {
    const seconds = timeout === undefined ? defaultTimeoutSeconds() : timeout;
    store.set(key, {
      value,
      expires_at: seconds === null ? null : Date.now() + seconds * 1000,
    });
  },

  delete(key: string): boolean {
    return store.delete(key);
  },

  clear(): void {
    store.clear();
  },

  clear_prefix(prefix: string): void {
    for (const key of [...store.keys()]) {
      if (key.startsWith(prefix)) {
        store.delete(key);
      }
    }
  },

  keys(): string[] {
    return [...store.keys()];
  },

  has(key: string): boolean {
    return this.get(key) !== undefined;
  },
};

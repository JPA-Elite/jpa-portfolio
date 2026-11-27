import { cache } from "@/lib/cache";

export type CacheDataResult = [unknown, string];

export function get_cache_data(
  func_name: string,
  args: Record<string, any> | null = null,
  timeout: number | null = null,
  defaultValue: unknown = null,
): CacheDataResult {
  const params = new URLSearchParams();
  if (args) {
    for (const [key, value] of Object.entries(args)) {
      params.append(key, String(value));
    }
  }
  const cache_key = args ? `${func_name}:${params.toString()}` : `${func_name}:all`;
  let cached_data = cache.get(cache_key);

  if (cached_data === undefined && defaultValue !== null) {
    cache.set(cache_key, defaultValue, timeout);
    cached_data = defaultValue;
  }

  return [cached_data, cache_key];
}

export function clear_cache_by_prefix(prefix: string): void {
  cache.clear_prefix(prefix);
}

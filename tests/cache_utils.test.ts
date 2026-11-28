import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  cache: {
    get: vi.fn(),
    set: vi.fn(),
    clear_prefix: vi.fn(),
  },
}));

vi.mock("@/lib/cache", () => ({
  cache: state.cache,
}));

import { clear_cache_by_prefix, get_cache_data } from "@/utils/cache";

describe("get_cache_data", () => {
  beforeEach(() => {
    Object.values(state.cache).forEach((mock) => mock.mockReset());
  });

  it("builds a stable key from the function and args", () => {
    state.cache.get.mockReturnValue("cached");

    const [data, key] = get_cache_data("gallery_list", { page: 2, order: "desc" });

    expect(data).toBe("cached");
    expect(key).toBe("gallery_list:page=2&order=desc");
    expect(state.cache.get).toHaveBeenCalledWith(key);
  });

  it("uses an all key without args", () => {
    state.cache.get.mockReturnValue([]);

    const [data, key] = get_cache_data("music_categories");

    expect(data).toEqual([]);
    expect(key).toBe("music_categories:all");
  });

  it("caches the default value when missing", () => {
    state.cache.get.mockReturnValue(undefined);

    const [data, key] = get_cache_data("gallery_list", { page: 1 }, 60, []);

    expect(data).toEqual([]);
    expect(state.cache.set).toHaveBeenCalledWith(key, [], 60);
  });

  it("does not cache a null default", () => {
    state.cache.get.mockReturnValue(undefined);

    const [data] = get_cache_data("missing", null);

    expect(data).toBeUndefined();
    expect(state.cache.set).not.toHaveBeenCalled();
  });

  it("returns an existing value even when a default is given", () => {
    state.cache.get.mockReturnValue("fresh");

    const [data] = get_cache_data("gallery_list", null, 60, "default");

    expect(data).toBe("fresh");
    expect(state.cache.set).not.toHaveBeenCalled();
  });
});

describe("clear_cache_by_prefix", () => {
  it("delegates to the cache prefix clear", () => {
    clear_cache_by_prefix("gallery_");

    expect(state.cache.clear_prefix).toHaveBeenCalledWith("gallery_");
  });
});

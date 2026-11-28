import { describe, expect, it, vi } from "vitest";

import { SeedService } from "@/Services/SeedService";

describe("SeedService", () => {
  it("skips seeding when documents already exist", async () => {
    const count_fn = vi.fn(async () => 3);
    const seed_fn = vi.fn(async () => 2);

    expect(await SeedService.ensure_seeded(count_fn, seed_fn)).toBe(0);
    expect(seed_fn).not.toHaveBeenCalled();
  });

  it("seeds an empty collection", async () => {
    const count_fn = vi.fn(async () => 0);
    const seed_fn = vi.fn(async () => 2);

    expect(await SeedService.ensure_seeded(count_fn, seed_fn)).toBe(2);
    expect(seed_fn).toHaveBeenCalledTimes(1);
  });

  it("propagates seeding failures", async () => {
    await expect(
      SeedService.ensure_seeded(
        async () => 0,
        async () => {
          throw new Error("seed failed");
        },
      ),
    ).rejects.toThrow("seed failed");
  });
});

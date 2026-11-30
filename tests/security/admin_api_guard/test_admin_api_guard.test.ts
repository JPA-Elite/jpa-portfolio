import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  documents: new Map<string, Record<string, any>>(),
  failing: false,
}));

const collection = {
  createIndex: async () => "expires_at_1",
  findOneAndUpdate: async (
    filter: Record<string, any>,
    update: Record<string, any>,
    options: { upsert?: boolean } = {},
  ) => {
    if (state.failing) {
      throw new Error("db down");
    }
    const key = String(filter.key);
    const existing = state.documents.get(key);
    const document: Record<string, any> =
      existing ?? { key, count: 0, ...(update.$setOnInsert ?? {}) };
    if (!existing) {
      if (!options.upsert) {
        return null;
      }
      state.documents.set(key, document);
    }
    document.count += Number(update.$inc?.count ?? 0);
    return document;
  },
};

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => collection,
}));

import { enforce_admin_api_rate_limit } from "@/security/admin_api_guard";

describe("admin api rate limit", () => {
  beforeEach(() => {
    state.documents.clear();
    state.failing = false;
    process.env.ADMIN_API_RATE_LIMIT = "2";
    process.env.ADMIN_API_RATE_WINDOW_SECONDS = "60";
  });

  afterEach(() => {
    delete process.env.ADMIN_API_RATE_LIMIT;
    delete process.env.ADMIN_API_RATE_WINDOW_SECONDS;
  });

  it("allows requests up to the configured limit", async () => {
    expect(await enforce_admin_api_rate_limit("user-1")).toBeNull();
    expect(await enforce_admin_api_rate_limit("user-1")).toBeNull();
  });

  it("rejects requests above the limit with retry metadata", async () => {
    await enforce_admin_api_rate_limit("user-1");
    await enforce_admin_api_rate_limit("user-1");

    const response = await enforce_admin_api_rate_limit("user-1");

    expect(response).not.toBeNull();
    expect(response?.status).toBe(429);
    expect(Number(response?.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await response?.json()).toMatchObject({
      ok: false,
      message: expect.stringContaining("Too many admin API requests"),
    });
  });

  it("counts each admin separately", async () => {
    await enforce_admin_api_rate_limit("user-1");
    await enforce_admin_api_rate_limit("user-1");

    expect(await enforce_admin_api_rate_limit("user-2")).toBeNull();
    expect(await enforce_admin_api_rate_limit("user-1")).not.toBeNull();
  });

  it("fails open when the shared store is unavailable", async () => {
    state.failing = true;

    expect(await enforce_admin_api_rate_limit("user-1")).toBeNull();
  });
});

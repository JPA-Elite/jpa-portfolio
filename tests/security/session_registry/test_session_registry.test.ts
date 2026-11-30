import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  documents: [] as Record<string, any>[],
  revoked: [] as Array<{ jti: string; expires_at: number | null }>,
  failing: false,
}));

function matches(document: Record<string, any>, filter: Record<string, any>): boolean {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && "$gt" in value) {
      return new Date(document[key]).getTime() > new Date(value.$gt).getTime();
    }
    return document[key] === value;
  });
}

const collection = {
  createIndex: async () => "expires_at_1",
  updateOne: async (
    filter: Record<string, any>,
    update: Record<string, any>,
    options: { upsert?: boolean } = {},
  ) => {
    if (state.failing) {
      throw new Error("db down");
    }
    const existing = state.documents.find((document) => matches(document, filter));
    if (existing) {
      Object.assign(existing, update.$set ?? {});
      return { matchedCount: 1, modifiedCount: 1 };
    }
    if (!options.upsert) {
      return { matchedCount: 0, modifiedCount: 0 };
    }
    state.documents.push({ ...filter, ...(update.$setOnInsert ?? {}), ...(update.$set ?? {}) });
    return { matchedCount: 0, modifiedCount: 1 };
  },
  findOne: async (filter: Record<string, any>) => {
    if (state.failing) {
      throw new Error("db down");
    }
    return state.documents.find((document) => matches(document, filter)) ?? null;
  },
  deleteOne: async (filter: Record<string, any>) => {
    if (state.failing) {
      throw new Error("db down");
    }
    const index = state.documents.findIndex((document) => matches(document, filter));
    if (index === -1) {
      return { deletedCount: 0 };
    }
    state.documents.splice(index, 1);
    return { deletedCount: 1 };
  },
  find: (filter: Record<string, any>) => ({
    sort: () => ({
      toArray: async () => {
        if (state.failing) {
          throw new Error("db down");
        }
        return state.documents.filter((document) => matches(document, filter));
      },
    }),
  }),
};

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => collection,
}));

vi.mock("@/security/session_revocation", () => ({
  revoke_session_token: async (jti: string, expires_at: number | null) => {
    state.revoked.push({ jti, expires_at });
    return true;
  },
}));

import {
  list_active_sessions,
  register_session,
  revoke_registered_session,
} from "@/security/session_registry";

const expires_at = Math.floor(Date.now() / 1000) + 3600;

describe("admin session registry", () => {
  beforeEach(() => {
    state.documents.length = 0;
    state.revoked.length = 0;
    state.failing = false;
  });

  it("registers and lists an active session", async () => {
    expect(
      await register_session({
        jti: "jti-1",
        user_id: "user-1",
        username: "admin",
        ip: "10.0.0.1",
        user_agent: "Playwright",
        expires_at,
      }),
    ).toBe(true);

    const sessions = await list_active_sessions("user-1");

    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      jti: "jti-1",
      user_id: "user-1",
      username: "admin",
      ip: "10.0.0.1",
    });
    expect(await list_active_sessions("user-2")).toEqual([]);
  });

  it("revokes a session owned by the admin", async () => {
    await register_session({
      jti: "jti-1",
      user_id: "user-1",
      username: "admin",
      ip: "10.0.0.1",
      user_agent: "Playwright",
      expires_at,
    });

    expect(await revoke_registered_session("jti-1", "user-1")).toBe(true);
    expect(state.revoked).toEqual([{ jti: "jti-1", expires_at }]);
    expect(state.documents).toHaveLength(0);
  });

  it("refuses to revoke a session owned by another admin", async () => {
    await register_session({
      jti: "jti-1",
      user_id: "user-1",
      username: "admin",
      ip: "10.0.0.1",
      user_agent: "Playwright",
      expires_at,
    });

    expect(await revoke_registered_session("jti-1", "user-2")).toBe(false);
    expect(state.revoked).toHaveLength(0);
    expect(state.documents).toHaveLength(1);
  });

  it("fails safely when the store is unavailable", async () => {
    state.failing = true;

    expect(
      await register_session({
        jti: "jti-1",
        user_id: "user-1",
        username: "admin",
        ip: "10.0.0.1",
        user_agent: "Playwright",
        expires_at,
      }),
    ).toBe(false);
    expect(await list_active_sessions("user-1")).toEqual([]);
    expect(await revoke_registered_session("jti-1", "user-1")).toBe(false);
  });
});

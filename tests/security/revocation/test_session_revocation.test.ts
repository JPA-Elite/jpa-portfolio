import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  documents: [] as Record<string, any>[],
  failing: false,
}));

function matches(document: Record<string, any>, filter: Record<string, any>): boolean {
  return Object.entries(filter).every(([key, value]) => document[key] === value);
}

const collection = {
  createIndex: async () => "expires_at_1",
  findOne: async (filter: Record<string, any>) => {
    if (state.failing) {
      throw new Error("db down");
    }
    return state.documents.find((document) => matches(document, filter)) ?? null;
  },
  updateOne: async (
    filter: Record<string, any>,
    update: Record<string, any>,
    options: { upsert?: boolean } = {},
  ) => {
    if (state.failing) {
      throw new Error("db down");
    }
    const existing = state.documents.find((document) => matches(document, filter));
    if (!existing) {
      if (!options.upsert) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      state.documents.push({ ...filter, ...(update.$set ?? {}), ...(update.$max ?? {}) });
      return { matchedCount: 0, modifiedCount: 1 };
    }
    Object.assign(existing, update.$set ?? {});
    for (const [key, value] of Object.entries(update.$max ?? {})) {
      existing[key] = Math.max(Number(existing[key] ?? 0), Number(value));
    }
    return { matchedCount: 1, modifiedCount: 1 };
  },
};

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => collection,
}));

import {
  is_session_token_revoked,
  revoke_session_token,
  revoke_user_sessions,
  session_issued_before_cutoff,
} from "@/security/session_revocation";

describe("session revocation", () => {
  beforeEach(() => {
    state.documents.length = 0;
    state.failing = false;
  });

  it("blocklists a revoked jti", async () => {
    const expires_at = Math.floor(Date.now() / 1000) + 3600;

    expect(await is_session_token_revoked("jti-1")).toBe(false);
    expect(await revoke_session_token("jti-1", expires_at)).toBe(true);
    expect(await is_session_token_revoked("jti-1")).toBe(true);
    expect(await is_session_token_revoked("jti-2")).toBe(false);
  });

  it("ignores missing jti values", async () => {
    expect(await revoke_session_token(null, null)).toBe(false);
    expect(await is_session_token_revoked(null)).toBe(false);
  });

  it("rejects sessions issued before a user cutoff", async () => {
    const now = Math.floor(Date.now() / 1000);

    expect(await session_issued_before_cutoff("user-1", now - 120)).toBe(false);
    expect(await revoke_user_sessions("user-1")).toBe(true);
    expect(await session_issued_before_cutoff("user-1", now - 120)).toBe(true);
    expect(await session_issued_before_cutoff("user-1", now + 120)).toBe(false);
    expect(await session_issued_before_cutoff("user-2", now - 120)).toBe(false);
  });

  it("keeps the highest cutoff when sessions are revoked twice", async () => {
    const now = Math.floor(Date.now() / 1000);

    await revoke_user_sessions("user-1");
    state.documents[0].cutoff = now - 600;
    await revoke_user_sessions("user-1");

    expect(await session_issued_before_cutoff("user-1", now - 300)).toBe(true);
  });

  it("fails open when the store is unavailable", async () => {
    state.failing = true;

    expect(await revoke_session_token("jti-1", null)).toBe(false);
    expect(await is_session_token_revoked("jti-1")).toBe(false);
    expect(await revoke_user_sessions("user-1")).toBe(false);
    expect(await session_issued_before_cutoff("user-1", 1)).toBe(false);
  });
});

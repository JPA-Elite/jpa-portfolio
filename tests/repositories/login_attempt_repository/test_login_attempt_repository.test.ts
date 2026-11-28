import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import {
  LOCKOUT_HOURS,
  LoginAttemptRepository,
  MAX_ATTEMPTS,
} from "@/Repositories/LoginAttemptRepository";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("LoginAttemptRepository", () => {
  beforeEach(() => {
    state.collection = fake_collection().collection;
  });

  it("creates a default attempt row on first read", async () => {
    state.collection.findOne.mockResolvedValue(null);
    const repo = new LoginAttemptRepository();

    const info = await repo.get_attempt_info();

    expect(info).toEqual({
      _id: "unknown_ip",
      attempts: 0,
      lockout_until: null,
      device: "Unknown",
    });
    expect(state.collection.insertOne).toHaveBeenCalledWith(info);
  });

  it("returns the stored attempt row", async () => {
    const stored = { _id: "1.1.1.1", attempts: 2, lockout_until: null, device: "Chrome" };
    state.collection.findOne.mockResolvedValue(stored);
    const repo = new LoginAttemptRepository({ ip: "1.1.1.1" });

    expect(await repo.get_attempt_info()).toBe(stored);
    expect(state.collection.findOne).toHaveBeenCalledWith(
      { _id: "1.1.1.1" },
      { projection: undefined },
    );
  });

  it("resets the attempts after a successful login", async () => {
    state.collection.findOne.mockResolvedValue({
      _id: "1.1.1.1",
      attempts: 2,
      lockout_until: new Date(),
      device: "Chrome",
    });
    const repo = new LoginAttemptRepository({ ip: "1.1.1.1", user_agent: "Mozilla/5.0 (Windows NT 10.0)" });

    const result = await repo.update_attempt(true);

    expect(result.attempts).toBe(0);
    expect(result.lockout_until).toBeNull();
    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { _id: "1.1.1.1" },
      { $set: expect.objectContaining({ attempts: 0, lockout_until: null }) },
      { upsert: true },
    );
  });

  it("increments attempts and locks out at the limit", async () => {
    state.collection.findOne.mockResolvedValue({
      _id: "1.1.1.1",
      attempts: MAX_ATTEMPTS - 1,
      lockout_until: null,
      device: "Chrome",
    });
    const repo = new LoginAttemptRepository({ ip: "1.1.1.1" });
    const before = Date.now();

    const result = await repo.update_attempt(false);

    expect(result.attempts).toBe(MAX_ATTEMPTS);
    expect(result.lockout_until).toBeInstanceOf(Date);
    const lockout = result.lockout_until as Date;
    expect(lockout.getMilliseconds()).toBe(0);
    expect(lockout.getTime()).toBeGreaterThanOrEqual(before + LOCKOUT_HOURS * 3600 * 1000 - 1000);
  });

  it("keeps counting below the limit", async () => {
    state.collection.findOne.mockResolvedValue({ _id: "1.1.1.1", attempts: 0, lockout_until: null });
    const repo = new LoginAttemptRepository({ ip: "1.1.1.1" });

    const result = await repo.update_attempt(false);

    expect(result.attempts).toBe(1);
    expect(result.lockout_until).toBeNull();
  });

  it("falls back to the os family for generic devices", async () => {
    state.collection.findOne.mockResolvedValue(null);
    const repo = new LoginAttemptRepository({
      ip: "1.1.1.1",
      user_agent: "SomeBot/1.0 (compatible; Linux x86_64)",
    });

    const info = await repo.get_attempt_info();

    expect(info.device).not.toBe("");
  });

  it("finds a login attempt by ObjectId or raw id", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });
    const repo = new LoginAttemptRepository();

    await repo.get_login_attempt_by_id(VALID_ID);
    await repo.get_login_attempt_by_id("raw-id");

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.findOne.mock.calls[1][0]).toEqual({ _id: "raw-id" });
  });

  it("deletes an attempt", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    const repo = new LoginAttemptRepository();

    expect(await repo.delete_login_attempt(VALID_ID)).toBe(true);

    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });
    expect(await repo.delete_login_attempt(VALID_ID)).toBe(false);
  });

  it("builds the search query with a numeric attempts filter", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;
    const repo = new LoginAttemptRepository();

    await repo.get_paginated_login_attempt_list(2, 10, SortOrder.ASC, "3");

    const query = collection.find.mock.calls[0][0];
    expect(query.$or).toEqual([
      { _id: { $regex: "3", $options: "i" } },
      { device: { $regex: "3", $options: "i" } },
      { attempts: 3 },
    ]);
    expect(collection.find).toHaveBeenCalledWith(query, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", 1]]);
    expect(cursor.skip).toHaveBeenCalledWith(10);
    expect(cursor.limit).toHaveBeenCalledWith(10);
  });

  it("paginates without a search term", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;
    const repo = new LoginAttemptRepository();

    expect(await repo.get_paginated_login_attempt_list(1, 10, SortOrder.DESC)).toEqual([[], 0]);
    expect(collection.find).toHaveBeenCalledWith({}, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).not.toHaveBeenCalled();
    expect(cursor.limit).toHaveBeenCalledWith(10);
  });
});

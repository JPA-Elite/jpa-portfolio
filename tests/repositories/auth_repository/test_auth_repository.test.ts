import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const state = vi.hoisted(() => ({
  collection: {
    findOne: vi.fn(),
    updateOne: vi.fn(),
  },
}));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { AuthRepository } from "@/Repositories/AuthRepository";

const USER_ID = new ObjectId("64b7f0f0f0f0f0f0f0f0f0f0").toHexString();

describe("AuthRepository lookups", () => {
  beforeEach(() => {
    state.collection.findOne.mockReset();
    state.collection.updateOne.mockReset();
  });

  it("looks admins up by username", async () => {
    state.collection.findOne.mockResolvedValue({ _id: new ObjectId(USER_ID), username: "admin" });

    const user = await new AuthRepository().find_by_username("admin");

    expect(state.collection.findOne).toHaveBeenCalledWith(
      { username: "admin", role: "admin" },
      { projection: undefined },
    );
    expect(user?.username).toBe("admin");
  });

  it("looks users up by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue(null);

    await new AuthRepository().find_by_id(USER_ID);

    const filter = state.collection.findOne.mock.calls[0][0] as { _id: ObjectId };

    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(filter._id.toHexString()).toBe(USER_ID);
  });

  it("trims the stored email and tolerates missing users", async () => {
    const repository = new AuthRepository();

    state.collection.findOne.mockResolvedValue({ email: "  admin@example.com  " });
    expect(await repository.get_user_email(USER_ID)).toBe("admin@example.com");

    state.collection.findOne.mockResolvedValue(null);
    expect(await repository.get_user_email(USER_ID)).toBe("");
  });
});

describe("AuthRepository writes", () => {
  beforeEach(() => {
    state.collection.updateOne.mockReset();
  });

  it("updates a user document with $set", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });

    await new AuthRepository().update_user(USER_ID, { email: "new@example.com" });

    const [filter, update, options] = state.collection.updateOne.mock.calls[0] as [
      { _id: ObjectId },
      Record<string, unknown>,
      { upsert: boolean },
    ];

    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(update).toEqual({ $set: { email: "new@example.com" } });
    expect(options).toEqual({ upsert: false });
  });

  it("stores the registered face reference", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });

    const saved = await new AuthRepository().update_face_reference(
      USER_ID,
      "crop-b64",
      "2026-01-01T00:00:00Z",
    );

    const update = state.collection.updateOne.mock.calls[0][1] as {
      $set: Record<string, unknown>;
    };

    expect(saved).toBe(true);
    expect(update.$set).toEqual({
      face_reference_crop_b64: "crop-b64",
      face_reference_hash: "",
      face_last_registered_at: "2026-01-01T00:00:00Z",
    });
  });

  it("reports a missing user when the face reference cannot be stored", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 });

    const saved = await new AuthRepository().update_face_reference(
      USER_ID,
      "crop-b64",
      "2026-01-01T00:00:00Z",
    );

    expect(saved).toBe(false);
  });

  it("records the verified face distance", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });

    const saved = await new AuthRepository().update_face_verified(
      USER_ID,
      "2026-01-02T00:00:00Z",
      0.42,
    );

    const update = state.collection.updateOne.mock.calls[0][1] as {
      $set: Record<string, unknown>;
    };

    expect(saved).toBe(true);
    expect(update.$set).toEqual({
      face_last_verified_at: "2026-01-02T00:00:00Z",
      face_last_verify_distance: 0.42,
    });
  });
});

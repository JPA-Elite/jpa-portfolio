import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { UserDisplayNameRepository } from "@/Repositories/UserDisplayNameRepository";
import { fake_collection } from "../shared/fake_collection";

describe("UserDisplayNameRepository", () => {
  let repo: UserDisplayNameRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new UserDisplayNameRepository();
  });

  it("finds a record by ip", async () => {
    state.collection.findOne.mockResolvedValue({ ip_address: "1.1.1.1" });

    expect(await repo.find_by_ip("1.1.1.1")).toEqual({ ip_address: "1.1.1.1" });
    expect(state.collection.findOne).toHaveBeenCalledWith(
      { ip_address: "1.1.1.1" },
      { projection: undefined },
    );
  });

  it("maps display names and skips empty ones", async () => {
    const { collection } = fake_collection([
      { ip_address: "1.1.1.1", display_name: "Jane" },
      { ip_address: "2.2.2.2", display_name: "" },
    ]);
    state.collection = collection;

    expect(await repo.find_display_names_by_ips(["1.1.1.1", "2.2.2.2"])).toEqual({
      "1.1.1.1": "Jane",
    });
    expect(collection.find).toHaveBeenCalledWith(
      { ip_address: { $in: ["1.1.1.1", "2.2.2.2"] } },
      { projection: { ip_address: 1, display_name: 1 } },
    );
  });

  it("returns an empty map without ips", async () => {
    expect(await repo.find_display_names_by_ips([])).toEqual({});
    expect(await repo.find_profiles_by_ips([])).toEqual({});
    expect(state.collection.find).not.toHaveBeenCalled();
  });

  it("maps profiles with null defaults", async () => {
    const { collection } = fake_collection([
      { ip_address: "1.1.1.1", display_name: "Jane", avatar_url: "https://avatar" },
      { ip_address: "2.2.2.2" },
    ]);
    state.collection = collection;

    expect(await repo.find_profiles_by_ips(["1.1.1.1", "2.2.2.2"])).toEqual({
      "1.1.1.1": { display_name: "Jane", avatar_url: "https://avatar" },
      "2.2.2.2": { display_name: null, avatar_url: null },
    });
  });

  it("upserts a display name", async () => {
    await repo.upsert_display_name("1.1.1.1", "Jane", 2, "2026-01-01");

    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { ip_address: "1.1.1.1" },
      {
        $set: {
          ip_address: "1.1.1.1",
          display_name: "Jane",
          change_count: 2,
          changed_date: "2026-01-01",
        },
      },
      { upsert: true },
    );
  });

  it("upserts an avatar", async () => {
    await repo.upsert_avatar("1.1.1.1", null, 1, "2026-01-01");

    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { ip_address: "1.1.1.1" },
      {
        $set: {
          ip_address: "1.1.1.1",
          avatar_url: null,
          avatar_change_count: 1,
          avatar_changed_date: "2026-01-01",
        },
      },
      { upsert: true },
    );
  });
});

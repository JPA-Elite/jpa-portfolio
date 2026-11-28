import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { BuiltApp } from "@/Models/BuiltApp";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("BuiltAppRepository", () => {
  let repo: BuiltAppRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new BuiltAppRepository();
  });

  it("looks up an app by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_built_app_by_id(VALID_ID);

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("combines search, platform and active filters", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(1);
    state.collection = collection;

    await repo.get_paginated_built_apps(2, 5, SortOrder.DESC, "notes", "mobile", true);

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$and).toHaveLength(3);
    expect(query.$and[0].$or).toHaveLength(10);
    expect(query.$and[1]).toEqual({ platform: "Mobile" });
    expect(query.$and[2]).toEqual({ is_active: true });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
  });

  it("capitalizes the platform filter", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_built_apps(1, 10, SortOrder.ASC, "", "desktop");

    expect(collection.countDocuments).toHaveBeenCalledWith({ platform: "Desktop" });
  });

  it("finds an active app by normalized slug", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.find_active_built_app_by_slug("  Notes ");

    expect(state.collection.findOne).toHaveBeenCalledWith(
      { slug: "notes", is_active: { $ne: false } },
      { projection: undefined },
    );
  });

  it("finds slugs that extend a base slug", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.find_by_slug_like("notes");

    expect(collection.find).toHaveBeenCalledWith(
      { slug: { $regex: "^notes(-\\d+)?$", $options: "i" } },
      { projection: undefined },
    );
  });

  it("lists active apps", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.get_active_built_apps();

    expect(collection.find).toHaveBeenCalledWith({ is_active: { $ne: false } }, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
  });

  it("counts and adds apps", async () => {
    state.collection.countDocuments.mockResolvedValue(8);
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    state.collection.insertMany.mockResolvedValue({ insertedIds: { 0: VALID_ID } });

    expect(await repo.count_built_apps()).toBe(8);
    expect(await repo.add_built_app(new BuiltApp({ slug: "notes" }))).toBe(VALID_ID);
    expect(await repo.add_many_built_apps([new BuiltApp({})])).toEqual([VALID_ID]);
    expect(await repo.add_many_built_apps([])).toEqual([]);
  });

  it("updates and deletes apps", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.update_built_app(VALID_ID, new BuiltApp({}))).toBe(true);
    expect(await repo.delete_built_app(VALID_ID)).toBe(false);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { KeyProjectRepository } from "@/Repositories/KeyProjectRepository";
import { KeyProject } from "@/Models/KeyProject";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("KeyProjectRepository", () => {
  let repo: KeyProjectRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new KeyProjectRepository();
  });

  it("looks up a project by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_key_project_by_id(VALID_ID);

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("combines the search, status and active filters", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(4);
    state.collection = collection;

    const [data, total] = await repo.get_paginated_key_projects(
      2,
      5,
      SortOrder.DESC,
      "port",
      "shipped",
      true,
    );

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$and).toHaveLength(3);
    expect(query.$and[0].$or).toHaveLength(12);
    expect(query.$and[0].$or[0]).toEqual({ "title.en": { $regex: "port", $options: "i" } });
    expect(query.$and[1]).toEqual({ status: "shipped" });
    expect(query.$and[2]).toEqual({ is_active: true });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(cursor.limit).toHaveBeenCalledWith(5);
    expect(data).toEqual([]);
    expect(total).toBe(4);
  });

  it("uses a single condition without $and", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_key_projects(1, 10, SortOrder.ASC, "", "planned");

    expect(collection.countDocuments).toHaveBeenCalledWith({ status: "planned" });
  });

  it("ignores unknown status values", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_key_projects(1, 10, SortOrder.ASC, "", "archived", false);

    expect(collection.countDocuments).toHaveBeenCalledWith({ is_active: false });
  });

  it("lists active projects", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.get_active_key_projects();

    expect(collection.find).toHaveBeenCalledWith({ is_active: { $ne: false } }, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
  });

  it("counts, adds and adds many projects", async () => {
    state.collection.countDocuments.mockResolvedValue(3);
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    state.collection.insertMany.mockResolvedValue({
      insertedIds: { 0: VALID_ID, 1: "64b000000000000000000002" },
    });

    expect(await repo.count_key_projects()).toBe(3);
    expect(await repo.add_key_project(new KeyProject({ stack: "Next.js" }))).toBe(VALID_ID);
    expect(
      await repo.add_many_key_projects([new KeyProject({}), new KeyProject({})]),
    ).toEqual([VALID_ID, "64b000000000000000000002"]);
  });

  it("returns an empty list for an empty bulk add", async () => {
    expect(await repo.add_many_key_projects([])).toEqual([]);
    expect(state.collection.insertMany).not.toHaveBeenCalled();
  });

  it("updates and deletes projects", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.update_key_project(VALID_ID, new KeyProject({}))).toBe(true);
    expect(await repo.delete_key_project(VALID_ID)).toBe(false);
    expect(state.collection.updateOne.mock.calls[0][2]).toEqual({ upsert: false });
  });
});

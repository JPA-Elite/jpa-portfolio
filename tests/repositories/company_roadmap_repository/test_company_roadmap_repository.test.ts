import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { CompanyRoadmapRepository } from "@/Repositories/CompanyRoadmapRepository";
import { CompanyRoadmap } from "@/Models/CompanyRoadmap";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("CompanyRoadmapRepository", () => {
  let repo: CompanyRoadmapRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new CompanyRoadmapRepository();
  });

  it("looks up a roadmap entry by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_company_roadmap_by_id(VALID_ID);

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("combines search, employment type and active filters", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(2);
    state.collection = collection;

    await repo.get_paginated_company_roadmaps(1, 10, SortOrder.DESC, "acme", "full-time", false);

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$and).toHaveLength(3);
    expect(query.$and[0].$or).toHaveLength(16);
    expect(query.$and[0].$or[0]).toEqual({ company_name: { $regex: "acme", $options: "i" } });
    expect(query.$and[1]).toEqual({
      employment_type: { $regex: "^full-time$", $options: "i" },
    });
    expect(query.$and[2]).toEqual({ is_active: false });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
  });

  it("supports single-condition filters", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_company_roadmaps(1, 10, SortOrder.ASC, "", "experience");

    expect(collection.countDocuments).toHaveBeenCalledWith({
      employment_type: { $regex: "^experience$", $options: "i" },
    });
  });

  it("uses an empty query with no filters", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_company_roadmaps(1, 10, SortOrder.ASC);

    expect(collection.countDocuments).toHaveBeenCalledWith({});
  });

  it("lists active entries", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.get_active_company_roadmaps();

    expect(collection.find).toHaveBeenCalledWith({ is_active: { $ne: false } }, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([
      ["sort_order", 1],
      ["_id", -1],
    ]);
  });

  it("counts and adds entries", async () => {
    state.collection.countDocuments.mockResolvedValue(5);
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    state.collection.insertMany.mockResolvedValue({ insertedIds: { 0: VALID_ID } });

    expect(await repo.count_company_roadmaps()).toBe(5);
    expect(
      await repo.add_company_roadmap(new CompanyRoadmap({ company_name: "Acme" })),
    ).toBe(VALID_ID);
    expect(await repo.add_many_company_roadmaps([new CompanyRoadmap({})])).toEqual([VALID_ID]);
    expect(await repo.add_many_company_roadmaps([])).toEqual([]);
  });

  it("updates and deletes entries", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 0 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });

    expect(await repo.update_company_roadmap(VALID_ID, new CompanyRoadmap({}))).toBe(false);
    expect(await repo.delete_company_roadmap(VALID_ID)).toBe(true);
  });
});

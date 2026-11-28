import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { GalleryRepository } from "@/Repositories/GalleryRepository";
import { Gallery } from "@/Models/Gallery";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("GalleryRepository", () => {
  let repo: GalleryRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new GalleryRepository();
  });

  it("looks up a gallery by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_gallery_by_id(VALID_ID);

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.findOne.mock.calls[0][1]).toEqual({ projection: undefined });
  });

  it("paginates newest first", async () => {
    const { collection, cursor } = fake_collection([{ _id: VALID_ID }]);
    collection.countDocuments.mockResolvedValue(9);
    state.collection = collection;

    const [data, total] = await repo.get_paginated_gallery_list(2, 5, SortOrder.DESC);

    expect(collection.find).toHaveBeenCalledWith({}, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(cursor.limit).toHaveBeenCalledWith(5);
    expect(data).toHaveLength(1);
    expect(total).toBe(9);
  });

  it("sorts ascending by default", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_gallery_list(1, 10, SortOrder.ASC);

    expect(cursor.sort).toHaveBeenCalledWith([["_id", 1]]);
  });

  it("adds a gallery and returns its id", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    const id = await repo.add_gallery(new Gallery({ title: { en: "Sunset" } }));

    expect(state.collection.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({ title: { en: "Sunset" } }),
    );
    expect(id).toBe(VALID_ID);
  });

  it("updates and deletes by ObjectId", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });

    expect(await repo.update_gallery(VALID_ID, new Gallery({ title: { en: "New" } }))).toBe(true);
    expect(String(state.collection.updateOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.updateOne.mock.calls[0][2]).toEqual({ upsert: false });

    expect(await repo.delete_gallery(VALID_ID)).toBe(true);
    expect(String(state.collection.deleteOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("reports a failed update or delete", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.update_gallery(VALID_ID, new Gallery({}))).toBe(false);
    expect(await repo.delete_gallery(VALID_ID)).toBe(false);
  });

  it("builds the search query from tags and locale", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;

    await repo.search_gallery_paginated("sun", "sky.sunset", "ceb", 2, 5, SortOrder.DESC);

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.tags).toEqual({ $in: ["sky", "sunset"] });
    expect(query.$or).toEqual([
      { "title.ceb": { $regex: "sun", $options: "i" } },
      { "description.ceb": { $regex: "sun", $options: "i" } },
    ]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(cursor.limit).toHaveBeenCalledWith(5);
  });

  it("accepts tag arrays and no search", async () => {
    const { collection } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;

    await repo.search_gallery_paginated("", ["sky"], "en", 1, 10, SortOrder.ASC);

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.tags).toEqual({ $in: ["sky"] });
    expect(query.$or).toBeUndefined();
  });

  it("lists sampled tags", async () => {
    const { collection, cursor } = fake_collection([{ _id: "sky" }, { _id: "sun" }]);
    state.collection = collection;

    const tags = await repo.get_all_tags(10);

    expect(collection.aggregate).toHaveBeenCalledWith(
      [{ $unwind: "$tags" }, { $group: { _id: "$tags" } }, { $sample: { size: 10 } }],
      { allowDiskUse: false },
    );
    expect(cursor.toArray).toHaveBeenCalled();
    expect(tags).toEqual(["sky", "sun"]);
  });
});

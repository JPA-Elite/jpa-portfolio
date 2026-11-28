import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { VideoRepository } from "@/Repositories/VideoRepository";
import { Video } from "@/Models/Video";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("VideoRepository", () => {
  let repo: VideoRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new VideoRepository();
  });

  it("looks up a video by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_video_by_id(VALID_ID);

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("paginates videos", async () => {
    const { collection, cursor } = fake_collection([{ _id: VALID_ID }]);
    collection.countDocuments.mockResolvedValue(3);
    state.collection = collection;

    const [data, total] = await repo.get_paginated_video_list(2, 5, SortOrder.DESC);

    expect(collection.find).toHaveBeenCalledWith({}, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(data).toHaveLength(1);
    expect(total).toBe(3);
  });

  it("adds, updates and deletes videos", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    const video = new Video({ title: { en: "Trip" } });

    expect(await repo.add_video(video)).toBe(VALID_ID);
    expect(await repo.update_video(VALID_ID, video)).toBe(true);
    expect(await repo.delete_video(VALID_ID)).toBe(true);

    expect(String(state.collection.updateOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.updateOne.mock.calls[0][2]).toEqual({ upsert: false });
  });

  it("reports failed writes", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 0 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.update_video(VALID_ID, new Video({}))).toBe(false);
    expect(await repo.delete_video(VALID_ID)).toBe(false);
  });

  it("searches by locale and tags", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;

    await repo.search_video_paginated("trip", "travel", "en", 2, 4, SortOrder.ASC);

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.tags).toEqual({ $in: ["travel"] });
    expect(query.$or).toEqual([
      { "title.en": { $regex: "trip", $options: "i" } },
      { "description.en": { $regex: "trip", $options: "i" } },
    ]);
    expect(cursor.sort).toHaveBeenCalledWith([["_id", 1]]);
    expect(cursor.skip).toHaveBeenCalledWith(4);
    expect(cursor.limit).toHaveBeenCalledWith(4);
  });

  it("skips tags and search when empty", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.search_video_paginated("", null, "en", 1, 10, SortOrder.DESC);

    expect(collection.countDocuments).toHaveBeenCalledWith({});
  });

  it("lists sampled tags", async () => {
    const { collection } = fake_collection([{ _id: "travel" }]);
    state.collection = collection;

    expect(await repo.get_all_tags()).toEqual(["travel"]);
    expect(collection.aggregate.mock.calls[0][0][2]).toEqual({ $sample: { size: 50 } });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { MusicRepository } from "@/Repositories/MusicRepository";
import { Music } from "@/Models/Music";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("MusicRepository", () => {
  let repo: MusicRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new MusicRepository();
  });

  it("looks up by id and url", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });

    await repo.get_music_by_id(VALID_ID);
    await repo.get_music_by_url("https://cloud/song.mp3");

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.findOne.mock.calls[1][0]).toEqual({ url: "https://cloud/song.mp3" });
  });

  it("paginates with combined search and category filters", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(0);
    state.collection = collection;

    await repo.get_paginated_music_list(2, 5, SortOrder.DESC, "love", "Pop");

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$and).toEqual([
      {
        $or: [
          { title: { $regex: "love", $options: "i" } },
          { artist: { $regex: "love", $options: "i" } },
        ],
      },
      { category: "Pop" },
    ]);
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
  });

  it("escapes the search term", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_music_list(1, 10, SortOrder.ASC, "a.b", "");

    expect(collection.countDocuments.mock.calls[0][0].$or[0].title.$regex).toBe("a\\.b");
  });

  it("ignores the All category", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_music_list(1, 10, SortOrder.ASC, "", "All");

    expect(collection.countDocuments).toHaveBeenCalledWith({});
  });

  it("returns distinct categories and counts", async () => {
    const { collection } = fake_collection([{ _id: "Pop", count: 3 }]);
    collection.distinct = vi.fn(async () => ["Pop", "Rock"]);
    state.collection = collection;

    expect(await repo.get_all_categories()).toEqual(["Pop", "Rock"]);
    expect(await repo.get_category_counts()).toEqual({ Pop: 3 });

    expect(collection.aggregate).toHaveBeenCalledWith(
      [{ $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
      { allowDiskUse: false },
    );
  });

  it("adds, updates and deletes tracks", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    state.collection.countDocuments.mockResolvedValue(7);
    const music = new Music({ title: "Song", artist: "Jane" });

    expect(await repo.add_music(music)).toBe(VALID_ID);
    expect(await repo.update_music(VALID_ID, music)).toBe(true);
    expect(await repo.delete_music(VALID_ID)).toBe(true);
    expect(await repo.get_total_music_count()).toBe(7);
  });

  it("reports failed writes", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 0 });
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.update_music(VALID_ID, new Music({}))).toBe(false);
    expect(await repo.delete_music(VALID_ID)).toBe(false);
  });
});

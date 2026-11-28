import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import {
  VisitRepository,
  normalizePlatformLabel,
  parseLegacyTimestamp,
} from "@/Repositories/VisitRepository";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("normalizePlatformLabel", () => {
  it("maps known platforms", () => {
    expect(normalizePlatformLabel("windows 10")).toBe("Windows");
    expect(normalizePlatformLabel("iPad")).toBe("iOS");
    expect(normalizePlatformLabel("mac os x")).toBe("macOS");
    expect(normalizePlatformLabel("chrome os")).toBe("ChromeOS");
    expect(normalizePlatformLabel("Ubuntu")).toBe("Linux");
    expect(normalizePlatformLabel("Android 14")).toBe("Android");
  });

  it("falls back to Other or a capitalized label", () => {
    expect(normalizePlatformLabel("")).toBe("Other");
    expect(normalizePlatformLabel(null)).toBe("Other");
    expect(normalizePlatformLabel("weird")).toBe("Weird");
  });
});

describe("parseLegacyTimestamp", () => {
  it("parses the legacy display format", () => {
    const parsed = parseLegacyTimestamp("12/31/2025 - 11:30 PM");

    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.getFullYear()).toBe(2025);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(31);
    expect(parsed?.getHours()).toBe(23);
    expect(parsed?.getMinutes()).toBe(30);
  });

  it("handles midnight and noon", () => {
    expect(parseLegacyTimestamp("01/01/2025 - 12:00 AM")?.getHours()).toBe(0);
    expect(parseLegacyTimestamp("01/01/2025 - 12:00 PM")?.getHours()).toBe(12);
  });

  it("passes dates through and rejects invalid input", () => {
    const date = new Date("2025-01-01T00:00:00Z");
    expect(parseLegacyTimestamp(date)).toBe(date);
    expect(parseLegacyTimestamp("not a date")).toBeNull();
    expect(parseLegacyTimestamp(123)).toBeNull();
  });
});

describe("VisitRepository", () => {
  let repo: VisitRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new VisitRepository();
  });

  it("builds the search query including site shortcuts", async () => {
    const { collection } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(1);
    state.collection = collection;

    await repo.get_paginated_documents(2, 5, SortOrder.DESC, "social");

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$or).toHaveLength(14);
    expect(query.$or[13]).toEqual({ page: { $in: expect.any(Array) } });
    expect(collection.find.mock.calls[0][0]).toEqual(query);
    expect(collection.find.mock.calls[0][1]).toEqual({ projection: undefined });
  });

  it("returns an empty page when nothing matches", async () => {
    state.collection.countDocuments.mockResolvedValue(0);

    expect(await repo.get_paginated_documents(1, 10, SortOrder.DESC, "chrome")).toEqual([[], 0]);
    expect(state.collection.find).not.toHaveBeenCalled();
  });

  it("clamps paging and sorts by id", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(3);
    state.collection = collection;

    await repo.get_paginated_documents(0, 500, SortOrder.ASC);

    expect(cursor.sort).toHaveBeenCalledWith([["_id", 1]]);
    expect(cursor.skip).not.toHaveBeenCalled();
    expect(cursor.limit).toHaveBeenCalledWith(100);
  });

  it("falls back to legacy timestamp pagination", async () => {
    const { collection } = fake_collection([
      { _id: "v1", timestamp: "01/01/2025 - 10:00 AM", page: "/music" },
      { _id: "v2", timestamp: "bogus" },
      { _id: "v3", timestamp: "01/02/2025 - 10:00 AM", page: "/portfolio" },
    ]);
    collection.countDocuments.mockRejectedValue(new Error("legacy collection"));
    state.collection = collection;

    const [docs, total] = await repo.get_paginated_documents(1, 10, SortOrder.DESC);

    expect(total).toBe(2);
    expect(docs.map((doc: any) => doc._id)).toEqual(["v3", "v1"]);
  });

  it("searches legacy documents by field and site", async () => {
    const { collection } = fake_collection([
      { _id: "v1", timestamp: "01/01/2025 - 10:00 AM", page: "/music", browser: "Chrome" },
      { _id: "v2", timestamp: "01/02/2025 - 10:00 AM", page: "/portfolio", browser: "Firefox" },
    ]);
    collection.countDocuments.mockRejectedValue(new Error("legacy collection"));
    state.collection = collection;

    const [by_browser] = await repo.get_paginated_documents(1, 10, SortOrder.ASC, "chrome");
    const [by_site] = await repo.get_paginated_documents(1, 10, SortOrder.ASC, "social");

    expect(by_browser.map((doc: any) => doc._id)).toEqual(["v1"]);
    expect(by_site.map((doc: any) => doc._id)).toEqual(["v1"]);
  });

  it("groups the device breakdown and merges labels", async () => {
    const { collection } = fake_collection([
      { _id: "Windows", count: 5 },
      { _id: "windows 10", count: 2 },
      { _id: "iOS", count: 3 },
      { _id: "Other", count: 0 },
    ]);
    state.collection = collection;

    expect(await repo.get_device_breakdown()).toEqual([
      { label: "Windows", count: 7 },
      { label: "iOS", count: 3 },
    ]);
  });

  it("caps the device breakdown with an Other slice", async () => {
    const { collection } = fake_collection([
      { _id: "A", count: 10 },
      { _id: "B", count: 9 },
      { _id: "C", count: 8 },
      { _id: "D", count: 7 },
      { _id: "E", count: 6 },
      { _id: "F", count: 5 },
      { _id: "G", count: 4 },
    ]);
    state.collection = collection;

    const slices = await repo.get_device_breakdown(4);

    expect(slices).toHaveLength(4);
    expect(slices[slices.length - 1]).toEqual({ label: "Other", count: 22 });
  });

  it("returns no slices when aggregation fails", async () => {
    state.collection.aggregate.mockImplementation(() => {
      throw new Error("db down");
    });

    expect(await repo.get_device_breakdown()).toEqual([]);
  });

  it("deletes a record by ObjectId", async () => {
    await repo.delete_system_info_by_id(VALID_ID);

    expect(String(state.collection.deleteOne.mock.calls[0][0]._id)).toBe(VALID_ID);
  });

  it("counts visitors and bots", async () => {
    state.collection.countDocuments
      .mockResolvedValueOnce(7)
      .mockResolvedValueOnce(2);

    expect(await repo.count_visits({ page: "/" })).toEqual({
      visitor_total_count: 7,
      bot_total_count: 2,
    });
    expect(state.collection.countDocuments.mock.calls[0][0].os.$not).toEqual({
      $regex: "^other$",
      $options: "i",
    });
  });

  it("clears visitors and reports the count", async () => {
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 5 });

    expect(await repo.delete_all_visitors()).toEqual({
      status: "success",
      message: "Deleted 5 visitor record(s).",
      deleted_count: 5,
    });
  });

  it("maps aggregation failure while clearing visitors", async () => {
    state.collection.deleteMany.mockRejectedValue(new Error("db down"));

    expect(await repo.delete_all_visitors()).toEqual({ status: "error", message: "Error: db down" });
  });

  it("reads visit type counts from aggregation", async () => {
    const { collection } = fake_collection([
      { _id: "visitor", count: 6 },
      { _id: "bot", count: 3 },
    ]);
    state.collection = collection;

    expect(await repo.get_visit_type_counts()).toEqual({
      visitor_total_count: 6,
      bot_total_count: 3,
    });
  });

  it("falls back to counted documents for visit types", async () => {
    state.collection.aggregate.mockImplementation(() => {
      throw new Error("db down");
    });
    state.collection.countDocuments.mockResolvedValueOnce(4).mockResolvedValueOnce(1);

    expect(await repo.get_visit_type_counts()).toEqual({
      visitor_total_count: 4,
      bot_total_count: 1,
    });
  });

  it("returns only records with image captures", async () => {
    const { collection } = fake_collection([
      { _id: "v1", image_capture: "https://cloud/v1.webp" },
      { _id: "v2" },
    ]);
    state.collection = collection;

    expect(await repo.find_all_image_captures()).toEqual(["https://cloud/v1.webp"]);
    expect(collection.find).toHaveBeenCalledWith({}, { projection: { image_capture: 1 } });
  });
});

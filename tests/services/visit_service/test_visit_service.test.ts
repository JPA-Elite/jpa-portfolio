import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  delete_image_from_cloudinary: vi.fn(),
}));

vi.mock("@/utils/media", () => ({
  delete_image_from_cloudinary: state.delete_image_from_cloudinary,
}));

import { VisitService } from "@/Services/VisitService";
import { SystemInfo } from "@/Models/SystemInfo";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_paginated_documents: vi.fn(),
    delete_system_info_by_id: vi.fn(),
    count_visits: vi.fn(),
    find_all_image_captures: vi.fn(),
    delete_all_visitors: vi.fn(),
  };
}

describe("VisitService", () => {
  let repo: ReturnType<typeof repository>;
  let service: VisitService;

  beforeEach(() => {
    repo = repository();
    service = new VisitService(repo as any);
    state.delete_image_from_cloudinary.mockReset();
    state.delete_image_from_cloudinary.mockResolvedValue(undefined);
  });

  it("maps documents and normalizes the site from the page", async () => {
    repo.get_paginated_documents.mockResolvedValue([
      [{ _id: "v1", page: "/music", site: "unknown" }],
      1,
    ]);

    const [items, total] = await service.get_paginated_system_info(1, 10, SortOrder.ASC, "chrome");

    expect(repo.get_paginated_documents).toHaveBeenCalledWith(1, 10, SortOrder.ASC, "chrome");
    expect(items[0]).toBeInstanceOf(SystemInfo);
    expect(items[0].site).toBe("social");
    expect(total).toBe(1);
  });

  it("keeps a known site untouched", async () => {
    repo.get_paginated_documents.mockResolvedValue([[{ _id: "v1", page: "/music", site: "admin" }], 1]);

    const [items] = await service.get_paginated_system_info(1, 10);

    expect(items[0].site).toBe("admin");
  });

  it("deletes records and their captures", async () => {
    const result = await service.delete_page_system_info([
      { _id: "v1", image_capture: "https://cloud/v1.webp" },
      { _id: "v2" },
    ]);

    expect(repo.delete_system_info_by_id).toHaveBeenCalledWith("v1");
    expect(repo.delete_system_info_by_id).toHaveBeenCalledWith("v2");
    expect(state.delete_image_from_cloudinary).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("success");
  });

  it("returns an error payload when a deletion fails", async () => {
    repo.delete_system_info_by_id.mockRejectedValue(new Error("db down"));

    const result = await service.delete_page_system_info([{ _id: "v1" }]);

    expect(result.status).toBe("error");
    expect(result.message).toBe("Error: db down");
  });

  it("counts visits", async () => {
    repo.count_visits.mockResolvedValue({ visitor_total_count: 3, bot_total_count: 1 });

    expect(await service.count_visits({ page: "/" })).toEqual({
      visitor_total_count: 3,
      bot_total_count: 1,
    });
    expect(repo.count_visits).toHaveBeenCalledWith({ page: "/" });
  });

  it("clears visitors and their captures after success", async () => {
    repo.find_all_image_captures.mockResolvedValue(["https://cloud/v1.webp", null]);
    repo.delete_all_visitors.mockResolvedValue({ status: "success", message: "Cleared" });

    const result = await service.delete_all_visitors();

    expect(result).toEqual({ status: "success", message: "Cleared" });
    expect(state.delete_image_from_cloudinary).toHaveBeenCalledTimes(1);
  });

  it("skips captures when clearing fails", async () => {
    repo.find_all_image_captures.mockResolvedValue(["https://cloud/v1.webp"]);
    repo.delete_all_visitors.mockResolvedValue({ status: "error", message: "Nope" });

    const result = await service.delete_all_visitors();

    expect(result.status).toBe("error");
    expect(state.delete_image_from_cloudinary).not.toHaveBeenCalled();
  });

  it("normalizes a boolean repository result", async () => {
    repo.find_all_image_captures.mockResolvedValue([]);
    repo.delete_all_visitors.mockResolvedValue(true);

    const result = await service.delete_all_visitors();

    expect(result).toEqual({ status: "success", message: "All visitor records cleared." });
  });

  it("returns an error payload when clearing throws", async () => {
    repo.find_all_image_captures.mockRejectedValue(new Error("db down"));

    const result = await service.delete_all_visitors();

    expect(result).toEqual({ status: "error", message: "Error: db down" });
  });
});

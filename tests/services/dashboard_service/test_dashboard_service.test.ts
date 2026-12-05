import { beforeEach, describe, expect, it, vi } from "vitest";

import { DashboardService } from "@/Services/DashboardService";
import { SortOrder } from "@/core/configurations";

function repos() {
  return {
    music: { count_documents: vi.fn() },
    gallery: { count_documents: vi.fn() },
    video: { count_documents: vi.fn() },
    key_project: { count_documents: vi.fn() },
    company_roadmap: { count_documents: vi.fn() },
    built_app: { count_documents: vi.fn() },
    activity: {
      find_recent: vi.fn(),
      delete_by_ids: vi.fn(),
      get_paginated: vi.fn(),
    },
    visit_service: {
      repository: {
        get_visit_type_counts: vi.fn(),
        get_device_breakdown: vi.fn(),
      },
      count_visits: vi.fn(),
    },
  };
}

describe("DashboardService", () => {
  let deps: ReturnType<typeof repos>;
  let service: DashboardService;

  beforeEach(() => {
    deps = repos();
    service = new DashboardService({
      music_repo: deps.music as any,
      gallery_repo: deps.gallery as any,
      video_repo: deps.video as any,
      key_project_repo: deps.key_project as any,
      company_roadmap_repo: deps.company_roadmap as any,
      built_app_repo: deps.built_app as any,
      activity_repo: deps.activity as any,
      visit_service: deps.visit_service as any,
    });
    Object.values(deps).forEach((repo: any) => {
      for (const value of Object.values(repo)) {
        if (typeof value === "function" && "mockReset" in value) {
          (value as any).mockReset();
        }
      }
      if (repo.repository) {
        Object.values(repo.repository).forEach((mock: any) => mock.mockReset());
      }
    });
    deps.music.count_documents.mockResolvedValue(4);
    deps.gallery.count_documents.mockResolvedValue(5);
    deps.video.count_documents.mockResolvedValue(6);
    deps.key_project.count_documents.mockResolvedValue(7);
    deps.company_roadmap.count_documents.mockResolvedValue(8);
    deps.built_app.count_documents.mockResolvedValue(9);
    deps.visit_service.repository.get_visit_type_counts.mockResolvedValue({
      visitor_total_count: 10,
      bot_total_count: 2,
    });
    deps.visit_service.repository.get_device_breakdown.mockResolvedValue([{ device: "mobile", count: 4 }]);
    deps.activity.find_recent.mockResolvedValue([{ _id: "a1" }]);
  });

  it("builds the summary from repositories", async () => {
    const summary = await service.get_summary(5);

    expect(summary).toEqual({
      visitor_total_count: 10,
      bot_total_count: 2,
      total_count: 12,
      total_music: 4,
      total_gallery: 5,
      total_video: 6,
      total_projects: 7,
      total_roadmaps: 8,
      total_built_apps: 9,
      device_breakdown: [{ device: "mobile", count: 4 }],
      recent_activity: [{ _id: "a1" }],
    });
    expect(deps.activity.find_recent).toHaveBeenCalledWith(5);
  });

  it("skips recent activity when the limit is zero and clamps large limits", async () => {
    await service.get_summary(0);
    expect(deps.activity.find_recent).not.toHaveBeenCalled();

    await service.get_summary(1000);
    expect(deps.activity.find_recent).toHaveBeenCalledWith(100);
  });

  it("treats failed counts as zero", async () => {
    deps.music.count_documents.mockRejectedValue(new Error("db down"));

    const summary = await service.get_summary();

    expect(summary.total_music).toBe(0);
    expect(summary.total_gallery).toBe(5);
  });

  it("falls back to the visit service when the repository count fails", async () => {
    deps.visit_service.repository.get_visit_type_counts.mockRejectedValue(new Error("db down"));
    deps.visit_service.count_visits.mockResolvedValue({ visitor_total_count: 3, bot_total_count: 1 });

    const summary = await service.get_summary();

    expect(summary.visitor_total_count).toBe(3);
    expect(summary.total_count).toBe(4);
  });

  it("returns zero visit counts when every source fails", async () => {
    deps.visit_service.repository.get_visit_type_counts.mockRejectedValue(new Error("db down"));
    deps.visit_service.count_visits.mockRejectedValue(new Error("db down"));
    deps.visit_service.repository.get_device_breakdown.mockRejectedValue(new Error("db down"));

    const summary = await service.get_summary();

    expect(summary.visitor_total_count).toBe(0);
    expect(summary.bot_total_count).toBe(0);
    expect(summary.device_breakdown).toEqual([]);
  });

  it("returns an empty recent list when activity lookup fails", async () => {
    deps.activity.find_recent.mockRejectedValue(new Error("db down"));

    const summary = await service.get_summary(3);

    expect(summary.recent_activity).toEqual([]);
  });

  it("deletes activity records", async () => {
    deps.activity.delete_by_ids.mockResolvedValue({ status: "success", deleted_count: 2 });

    expect(await service.delete_activity_logs(["a1", "a2"])).toEqual({
      status: "success",
      message: "Deleted 2 record(s).",
      deleted_count: 2,
    });
    expect(deps.activity.delete_by_ids).toHaveBeenCalledWith(["a1", "a2"]);
  });

  it("reports a missing activity record", async () => {
    deps.activity.delete_by_ids.mockResolvedValue({ status: "success", deleted_count: 0 });

    expect(await service.delete_activity_logs(["missing"])).toEqual({
      status: "error",
      message: "Activity record not found.",
    });
  });

  it("allows clearing all activity with an empty id list", async () => {
    deps.activity.delete_by_ids.mockResolvedValue({ status: "success", deleted_count: 9 });

    expect(await service.delete_activity_logs([])).toEqual({
      status: "success",
      message: "Deleted 9 record(s).",
      deleted_count: 9,
    });
  });

  it("maps repository errors to an error payload", async () => {
    deps.activity.delete_by_ids.mockResolvedValue({ status: "error", message: "Invalid record IDs." });
    expect(await service.delete_activity_logs([])).toEqual({
      status: "error",
      message: "Invalid record IDs.",
    });

    deps.activity.delete_by_ids.mockRejectedValue(new Error("db down"));
    expect(await service.delete_activity_logs([])).toEqual({
      status: "error",
      message: "Error: db down",
    });
  });

  it("returns paged activity and falls back to an empty page", async () => {
    deps.activity.get_paginated.mockResolvedValueOnce([[{ _id: "a1" }], 2]);

    expect(await service.get_paginated_recent_activity(1, 10, SortOrder.ASC, "login")).toEqual([
      [{ _id: "a1" }],
      2,
    ]);
    expect(deps.activity.get_paginated).toHaveBeenCalledWith(1, 10, SortOrder.ASC, "login");

    deps.activity.get_paginated.mockRejectedValueOnce(new Error("db down"));
    expect(await service.get_paginated_recent_activity()).toEqual([[], 0]);
  });

  it("returns recent activity or an empty list on error", async () => {
    expect(await service.get_recent_activity(10)).toEqual([{ _id: "a1" }]);
    deps.activity.find_recent.mockRejectedValue(new Error("db down"));
    expect(await service.get_recent_activity()).toEqual([]);
  });
});

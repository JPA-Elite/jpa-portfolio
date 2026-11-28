import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  visit_service: {
    count_visits: vi.fn(),
    get_paginated_system_info: vi.fn(),
    delete_page_system_info: vi.fn(),
    delete_all_visitors: vi.fn(),
  },
  dashboard_service: {
    delete_activity_logs: vi.fn(),
    get_paginated_recent_activity: vi.fn(),
    get_summary: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  visit_service: () => state.visit_service,
  dashboard_service: () => state.dashboard_service,
}));

import {
  clear_all_activity_route,
  clear_all_visitors_route,
  dashboard_summary_route,
  recent_activity_delete_route,
  recent_activity_route,
  visits_delete_route,
  visits_info_route,
  visits_list_route,
} from "@/Controllers/api/DashboardController";
import { SortOrder } from "@/core/configurations";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = {};
  const init: RequestInit = { method, headers };
  if (body) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${path}`, init);
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

function reset(): void {
  Object.values(state.visit_service).forEach((mock) => mock.mockReset());
  Object.values(state.dashboard_service).forEach((mock) => mock.mockReset());
}

describe("visits_info_route", () => {
  beforeEach(reset);

  it("sums visitor and bot counts", async () => {
    state.visit_service.count_visits.mockResolvedValue({ visitor_total_count: 4, bot_total_count: 2 });

    const response = await visits_info_route(request("/admin/api/visits-info"));

    expect(await payload(response)).toEqual({
      data: null,
      visitor_total_count: 4,
      bot_total_count: 2,
      total_count: 6,
    });
  });
});

describe("visits_list_route", () => {
  beforeEach(reset);

  it("clamps paging and maps documents", async () => {
    state.visit_service.get_paginated_system_info.mockResolvedValue([
      [{ to_dict: () => ({ _id: "v1" }) }],
      12,
    ]);

    const response = await visits_list_route(
      request("/admin/api/visits-list?page=2&perPage=250&search=chrome&order=asc"),
    );

    expect(state.visit_service.get_paginated_system_info).toHaveBeenCalledWith(
      2,
      100,
      SortOrder.ASC,
      "chrome",
    );
    expect(await payload(response)).toEqual({
      data: [{ _id: "v1" }],
      total: 12,
      page: 2,
      perPage: 100,
    });
  });
});

describe("visits_delete_route", () => {
  beforeEach(reset);

  it("deletes explicit records", async () => {
    state.visit_service.delete_page_system_info.mockResolvedValue({ status: "success", message: "Deleted" });

    const response = await visits_delete_route(
      request("/admin/api/visits-delete", "POST", { records: [{ _id: "v1" }] }),
      "",
    );

    expect(state.visit_service.delete_page_system_info).toHaveBeenCalledWith([{ _id: "v1" }]);
    expect(await payload(response)).toEqual({ ok: true, message: "Deleted" });
  });

  it("falls back to the path id", async () => {
    state.visit_service.delete_page_system_info.mockResolvedValue({ status: "success", message: "" });

    await visits_delete_route(request("/admin/api/visits-delete/v9", "DELETE"), "v9");

    expect(state.visit_service.delete_page_system_info).toHaveBeenCalledWith([{ _id: "v9" }]);
  });

  it("rejects an empty selection", async () => {
    const response = await visits_delete_route(request("/admin/api/visits-delete", "POST"), "");

    expect(await payload(response)).toEqual({ ok: false, message: "Invalid record IDs." });
    expect(state.visit_service.delete_page_system_info).not.toHaveBeenCalled();
  });
});

describe("activity routes", () => {
  beforeEach(reset);

  it("deletes selected activity logs", async () => {
    state.dashboard_service.delete_activity_logs.mockResolvedValue({ status: "success", message: "" });

    const response = await recent_activity_delete_route(
      request("/admin/api/recent-activity-delete", "POST", { record_ids: ["a1", "a2"] }),
    );

    expect(state.dashboard_service.delete_activity_logs).toHaveBeenCalledWith(["a1", "a2"]);
    expect((await payload(response)).ok).toBe(true);
  });

  it("returns an error payload for an empty activity selection", async () => {
    const response = await recent_activity_delete_route(
      request("/admin/api/recent-activity-delete", "POST"),
    );

    expect(await payload(response)).toEqual({ ok: false, message: "Invalid record IDs." });
  });

  it("clears all visitors", async () => {
    state.visit_service.delete_all_visitors.mockResolvedValue({ status: "success", message: "Cleared" });

    const response = await clear_all_visitors_route(
      request("/admin/api/clear-all-visitors", "POST"),
    );

    expect(await payload(response)).toEqual({ ok: true, message: "Cleared" });
  });

  it("clears all activity and maps thrown failures", async () => {
    state.dashboard_service.delete_activity_logs
      .mockResolvedValueOnce({ status: "success", message: "" })
      .mockRejectedValueOnce(new Error("db down"));

    const cleared = await clear_all_activity_route(request("/admin/api/clear-all-activity", "POST"));
    const failed = await clear_all_activity_route(request("/admin/api/clear-all-activity", "POST"));

    expect((await payload(cleared)).ok).toBe(true);
    expect(await payload(failed)).toEqual({ ok: false, message: "Error: db down" });
  });

  it("lists recent activity with clamped paging", async () => {
    state.dashboard_service.get_paginated_recent_activity.mockResolvedValue([[], 0]);

    const response = await recent_activity_route(
      request("/admin/api/recent-activity?page=0&perPage=0&order=desc"),
    );

    expect(state.dashboard_service.get_paginated_recent_activity).toHaveBeenCalledWith(
      1,
      1,
      SortOrder.DESC,
      "",
    );
    expect(await payload(response)).toEqual({ data: [], total: 0, page: 1, perPage: 1 });
  });
});

describe("dashboard_summary_route", () => {
  beforeEach(reset);

  it("uses the query limit when provided", async () => {
    state.dashboard_service.get_summary.mockResolvedValue({ visitors: 3 });

    const response = await dashboard_summary_route(
      request("/admin/api/dashboard-summary?recent_limit=5"),
      0,
    );

    expect(state.dashboard_service.get_summary).toHaveBeenCalledWith(5);
    expect(await payload(response)).toEqual({ visitors: 3 });
  });

  it("defaults the limit to zero", async () => {
    state.dashboard_service.get_summary.mockResolvedValue({});

    await dashboard_summary_route(request("/admin/api/dashboard-summary"), 8);

    expect(state.dashboard_service.get_summary).toHaveBeenCalledWith(0);
  });
});

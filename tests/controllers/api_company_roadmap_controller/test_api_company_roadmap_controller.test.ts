import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    seed_default_company_roadmaps_if_empty: vi.fn(),
    get_paginated_company_roadmaps: vi.fn(),
    add_company_roadmap: vi.fn(),
    update_company_roadmap: vi.fn(),
    delete_company_roadmap: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  company_roadmap_service: () => state.service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import { SortOrder } from "@/core/configurations";
import {
  add_company_roadmap_route,
  company_roadmap_list_route,
  delete_company_roadmap_route,
  update_company_roadmap_route,
} from "@/Controllers/api/CompanyRoadmapController";

function form_request(path: string, body: Record<string, string> = {}): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("company_roadmap_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.service.seed_default_company_roadmaps_if_empty.mockResolvedValue(undefined);
  });

  it("seeds defaults and forwards the filters", async () => {
    state.service.get_paginated_company_roadmaps.mockResolvedValue([
      [{ to_dict: () => ({ _id: "1", company_name: "Acme" }) }],
      21,
    ]);

    const response = await company_roadmap_list_route(
      new Request(
        "http://localhost/api/company-roadmap-list?page=3&per_page=10&search=acme&employment_type=experience&is_active=1&order=asc",
      ),
    );

    expect(state.service.get_paginated_company_roadmaps).toHaveBeenCalledWith(
      3,
      10,
      SortOrder.ASC,
      "acme",
      "experience",
      true,
    );
    expect(await payload(response)).toEqual({
      roadmaps: [{ _id: "1", company_name: "Acme" }],
      total_roadmaps: 21,
      total_pages: 3,
      search: "acme",
      employment_type: "experience",
      is_active: true,
    });
  });

  it("falls back to defaults for invalid paging values", async () => {
    state.service.get_paginated_company_roadmaps.mockResolvedValue([[], 0]);

    await company_roadmap_list_route(
      new Request("http://localhost/api/company-roadmap-list?page=abc&per_page=xyz"),
    );

    expect(state.service.get_paginated_company_roadmaps).toHaveBeenCalledWith(
      1,
      10,
      SortOrder.DESC,
      "",
      "",
      null,
    );
  });
});

describe("mutating company roadmap routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("creates an entry with localized fields", async () => {
    state.service.add_company_roadmap.mockResolvedValue("roadmap-1");

    const response = await add_company_roadmap_route(
      form_request("/admin/api/company-roadmap-add", {
        company_name: " Acme ",
        role_title: "Engineer",
        definition: "Building things",
        definition_ceb: "Pagtukod",
      }),
    );

    expect(state.service.add_company_roadmap).toHaveBeenCalledWith(
      expect.objectContaining({
        company_name: "Acme",
        role_title: "Engineer",
        definition_i18n: { en: "Building things", ceb: "Pagtukod", fil_PH: "" },
      }),
    );
    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({
      message: "Company roadmap entry added successfully.",
      roadmap_id: "roadmap-1",
    });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("profile_ui_");
  });

  it("returns 404 for missing update and delete targets", async () => {
    state.service.update_company_roadmap.mockResolvedValue(false);
    state.service.delete_company_roadmap.mockResolvedValue(false);

    const updated = await update_company_roadmap_route(
      form_request("/admin/api/company-roadmap-update/x"),
      "x",
    );
    const deleted = await delete_company_roadmap_route(
      form_request("/admin/api/company-roadmap-delete/x"),
      "x",
    );

    expect(updated.status).toBe(404);
    expect(deleted.status).toBe(404);
    expect(await payload(deleted)).toEqual({ message: "Company roadmap entry not found." });
    expect(state.clear_cache_by_prefix).not.toHaveBeenCalled();
  });

  it("updates and deletes existing entries", async () => {
    state.service.update_company_roadmap.mockResolvedValue(true);
    state.service.delete_company_roadmap.mockResolvedValue(true);

    const updated = await update_company_roadmap_route(
      form_request("/admin/api/company-roadmap-update/x"),
      "x",
    );
    const deleted = await delete_company_roadmap_route(
      form_request("/admin/api/company-roadmap-delete/x"),
      "x",
    );

    expect(await payload(updated)).toEqual({ message: "Company roadmap entry updated successfully." });
    expect(await payload(deleted)).toEqual({ message: "Company roadmap entry deleted successfully." });
  });
});

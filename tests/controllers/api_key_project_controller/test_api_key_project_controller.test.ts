import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    seed_default_projects_if_empty: vi.fn(),
    get_paginated_key_projects: vi.fn(),
    add_key_project: vi.fn(),
    update_key_project: vi.fn(),
    delete_key_project: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  key_project_service: () => state.service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import { SortOrder } from "@/core/configurations";
import {
  add_key_project_route,
  delete_key_project_route,
  key_project_list_route,
  update_key_project_route,
} from "@/Controllers/api/KeyProjectController";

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

describe("key_project_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.service.seed_default_projects_if_empty.mockResolvedValue(undefined);
  });

  it("seeds defaults and forwards the filters", async () => {
    state.service.get_paginated_key_projects.mockResolvedValue([
      [{ to_dict: () => ({ _id: "1", title: "Portfolio" }) }],
      11,
    ]);

    const response = await key_project_list_route(
      new Request(
        "http://localhost/api/key-project-list?page=2&per_page=5&search=port&status=shipped&order=asc",
      ),
    );

    expect(state.service.seed_default_projects_if_empty).toHaveBeenCalled();
    expect(state.service.get_paginated_key_projects).toHaveBeenCalledWith(
      2,
      5,
      SortOrder.ASC,
      "port",
      "shipped",
      null,
    );
    expect(await payload(response)).toEqual({
      projects: [{ _id: "1", title: "Portfolio" }],
      total_projects: 11,
      total_pages: 3,
      search: "port",
      status: "shipped",
      is_active: null,
    });
  });

  it("ignores unknown status filters and parses is_active", async () => {
    state.service.get_paginated_key_projects.mockResolvedValue([[], 0]);

    await key_project_list_route(
      new Request("http://localhost/api/key-project-list?status=archived&is_active=false"),
    );

    expect(state.service.get_paginated_key_projects).toHaveBeenCalledWith(
      1,
      10,
      SortOrder.DESC,
      "",
      "",
      false,
    );
  });

  it("continues when seeding fails", async () => {
    state.service.seed_default_projects_if_empty.mockRejectedValue(new Error("db down"));
    state.service.get_paginated_key_projects.mockResolvedValue([[], 0]);

    const response = await key_project_list_route(
      new Request("http://localhost/api/key-project-list"),
    );

    expect(response.status).toBe(200);
    expect(await payload(response)).toMatchObject({ total_projects: 0 });
  });
});

describe("mutating key project routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("creates a project and clears the profile cache", async () => {
    state.service.add_key_project.mockResolvedValue("project-1");

    const response = await add_key_project_route(
      form_request("/admin/api/key-project-add", { stack: " Next.js ", status: "shipped" }),
    );

    expect(state.service.add_key_project).toHaveBeenCalledWith(
      expect.objectContaining({ stack: "Next.js", status: "shipped" }),
    );
    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({
      message: "Key project added successfully.",
      project_id: "project-1",
    });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("profile_ui_");
  });

  it("returns 404 when an update misses", async () => {
    state.service.update_key_project.mockResolvedValue(false);

    const response = await update_key_project_route(
      form_request("/admin/api/key-project-update/x"),
      "x",
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ message: "Key project not found." });
    expect(state.clear_cache_by_prefix).not.toHaveBeenCalled();
  });

  it("updates and deletes existing projects", async () => {
    state.service.update_key_project.mockResolvedValue(true);
    state.service.delete_key_project.mockResolvedValue(true);

    const updated = await update_key_project_route(form_request("/admin/api/key-project-update/x"), "x");
    const deleted = await delete_key_project_route(form_request("/admin/api/key-project-delete/x"), "x");

    expect(await payload(updated)).toEqual({ message: "Key project updated successfully." });
    expect(await payload(deleted)).toEqual({ message: "Key project deleted successfully." });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledTimes(2);
  });

  it("returns 404 when a delete misses", async () => {
    state.service.delete_key_project.mockResolvedValue(false);

    const response = await delete_key_project_route(
      form_request("/admin/api/key-project-delete/x"),
      "x",
    );

    expect(response.status).toBe(404);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    seed_default_built_apps_if_empty: vi.fn(),
    get_paginated_built_apps: vi.fn(),
    add_built_app: vi.fn(),
    update_built_app: vi.fn(),
    delete_built_app: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  built_app_service: () => state.service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import { SortOrder } from "@/core/configurations";
import {
  add_built_app_route,
  built_app_list_route,
  delete_built_app_route,
  update_built_app_route,
} from "@/Controllers/api/BuiltAppController";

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

describe("built_app_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.service.seed_default_built_apps_if_empty.mockResolvedValue(undefined);
  });

  it("forwards filters and maps entries", async () => {
    state.service.get_paginated_built_apps.mockResolvedValue([
      [{ to_dict: () => ({ _id: "1", slug: "notes" }) }],
      6,
    ]);

    const response = await built_app_list_route(
      new Request(
        "http://localhost/api/built-app-list?page=2&per_page=5&search=note&platform=mobile&is_active=1",
      ),
    );

    expect(state.service.get_paginated_built_apps).toHaveBeenCalledWith(
      2,
      5,
      SortOrder.DESC,
      "note",
      "mobile",
      true,
    );
    expect(await payload(response)).toMatchObject({
      apps: [{ _id: "1", slug: "notes" }],
      total_apps: 6,
      total_pages: 2,
      platform: "mobile",
      is_active: true,
    });
  });

  it("drops unsupported platforms", async () => {
    state.service.get_paginated_built_apps.mockResolvedValue([[], 0]);

    await built_app_list_route(new Request("http://localhost/api/built-app-list?platform=web"));

    expect(state.service.get_paginated_built_apps).toHaveBeenCalledWith(
      1,
      10,
      SortOrder.DESC,
      "",
      "",
      null,
    );
  });
});

describe("mutating built app routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("requires an English name", async () => {
    const response = await add_built_app_route(
      form_request("/admin/api/built-app-add", { slug: "notes" }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors).toEqual({ "name.en": "English name is required." });
    expect(state.service.add_built_app).not.toHaveBeenCalled();
  });

  it("creates an app and clears portfolio caches", async () => {
    state.service.add_built_app.mockResolvedValue("app-1");

    const response = await add_built_app_route(
      form_request("/admin/api/built-app-add", {
        name: JSON.stringify({ en: "Notes" }),
        slug: "notes",
        technologies: JSON.stringify(["typescript", " "]),
      }),
    );

    expect(state.service.add_built_app).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "notes",
        technologies: [expect.objectContaining({ value: "typescript" })],
      }),
    );
    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({ message: "Built app added successfully.", app_id: "app-1" });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("portfolio_");
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("app_details_");
  });

  it("returns 404 for missing update and delete targets", async () => {
    state.service.update_built_app.mockResolvedValue(false);
    state.service.delete_built_app.mockResolvedValue(false);

    const updated = await update_built_app_route(form_request("/admin/api/built-app-update/x"), "x");
    const deleted = await delete_built_app_route(form_request("/admin/api/built-app-delete/x"), "x");

    expect(updated.status).toBe(404);
    expect(deleted.status).toBe(404);
    expect(state.clear_cache_by_prefix).not.toHaveBeenCalled();
  });

  it("updates and deletes existing apps", async () => {
    state.service.update_built_app.mockResolvedValue(true);
    state.service.delete_built_app.mockResolvedValue(true);

    const updated = await update_built_app_route(
      form_request("/admin/api/built-app-update/x", { name: JSON.stringify({ en: "Notes" }) }),
      "x",
    );
    const deleted = await delete_built_app_route(form_request("/admin/api/built-app-delete/x"), "x");

    expect(await payload(updated)).toEqual({ message: "Built app updated successfully." });
    expect(await payload(deleted)).toEqual({ message: "Built app deleted successfully." });
  });
});

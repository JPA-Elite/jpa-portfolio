import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    search_gallery_paginated: vi.fn(),
    get_paginated_gallery_list: vi.fn(),
    add_gallery: vi.fn(),
    update_gallery: vi.fn(),
    delete_gallery: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  gallery_service: () => state.service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import {
  add_gallery_route,
  delete_gallery_route,
  gallery_list_route,
  update_gallery_route,
} from "@/Controllers/api/GalleryController";
import { SortOrder } from "@/core/configurations";
import {
  GALLERY_ADD_MSG,
  GALLERY_DELETE_MSG,
  GALLERY_NOT_FOUND_ERROR,
  GALLERY_UPDATE_ERROR,
  GALLERY_UPDATE_MSG,
} from "@/constants/messages";

function entry(id: string): Record<string, unknown> {
  return { to_dict: () => ({ _id: id, title: `Gallery ${id}` }) };
}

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

describe("gallery_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns a paginated gallery payload", async () => {
    state.service.get_paginated_gallery_list.mockResolvedValue([[entry("1"), entry("2")], 12]);

    const response = await gallery_list_route(
      new Request("http://localhost/api/gallery-list?page=2&per_page=5&order=desc"),
    );

    expect(state.service.get_paginated_gallery_list).toHaveBeenCalledWith(2, 5, SortOrder.DESC);
    expect(await payload(response)).toEqual({
      gallery: [
        { _id: "1", title: "Gallery 1" },
        { _id: "2", title: "Gallery 2" },
      ],
      total_gallery: 12,
      total_pages: 3,
      search: "",
    });
  });

  it("uses the search branch when a query is present", async () => {
    state.service.search_gallery_paginated.mockResolvedValue([[entry("9")], 1]);

    const response = await gallery_list_route(
      new Request("http://localhost/api/gallery-list?search=%20sunset%20&page=1&per_page=10&order=asc"),
    );

    expect(state.service.search_gallery_paginated).toHaveBeenCalledWith(
      "sunset",
      null,
      "en",
      1,
      10,
      SortOrder.ASC,
    );
    expect(await payload(response)).toMatchObject({ total_gallery: 1, search: "sunset" });
  });
});

describe("mutating gallery routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("creates a gallery entry and clears the gallery cache", async () => {
    state.service.add_gallery.mockResolvedValue("gallery-1");

    const response = await add_gallery_route(
      form_request("/admin/api/gallery-add", { title: JSON.stringify({ en: "Sunset" }) }),
    );

    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({ message: GALLERY_ADD_MSG, gallery_id: "gallery-1" });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("gallery_");
  });

  it("updates an existing gallery entry", async () => {
    state.service.update_gallery.mockResolvedValue(true);

    const response = await update_gallery_route(
      form_request("/admin/api/gallery-update/gallery-1", {
        title: JSON.stringify({ en: "Updated" }),
      }),
      "gallery-1",
    );

    expect(state.service.update_gallery).toHaveBeenCalledWith(
      "gallery-1",
      expect.objectContaining({ title: { en: "Updated" } }),
    );
    expect(await payload(response)).toEqual({ message: GALLERY_UPDATE_MSG });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("gallery_");
  });

  it("reports a failed update without clearing the cache", async () => {
    state.service.update_gallery.mockResolvedValue(false);

    const response = await update_gallery_route(form_request("/admin/api/gallery-update/x"), "x");

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ message: GALLERY_UPDATE_ERROR });
    expect(state.clear_cache_by_prefix).not.toHaveBeenCalled();
  });

  it("deletes a gallery entry or reports it missing", async () => {
    state.service.delete_gallery.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const deleted = await delete_gallery_route(form_request("/admin/api/gallery-delete/1"), "1");
    const missing = await delete_gallery_route(form_request("/admin/api/gallery-delete/2"), "2");

    expect(await payload(deleted)).toEqual({ message: GALLERY_DELETE_MSG });
    expect(missing.status).toBe(404);
    expect(await payload(missing)).toEqual({ message: GALLERY_NOT_FOUND_ERROR });
  });
});

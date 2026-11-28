import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    search_video_paginated: vi.fn(),
    get_paginated_video_list: vi.fn(),
    add_video: vi.fn(),
    update_video: vi.fn(),
    delete_video: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  video_service: () => state.service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import {
  add_video_route,
  delete_video_route,
  update_video_route,
  video_list_route,
} from "@/Controllers/api/VideoController";
import { SortOrder } from "@/core/configurations";
import {
  VIDEO_ADD_MSG,
  VIDEO_DELETE_MSG,
  VIDEO_NOT_FOUND_ERROR,
  VIDEO_UPDATE_FAILED_ERROR,
  VIDEO_UPDATE_MSG,
} from "@/constants/messages";

function entry(id: string): Record<string, unknown> {
  return { to_dict: () => ({ _id: id, title: `Video ${id}` }) };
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

describe("video_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("lists videos without a search term", async () => {
    state.service.get_paginated_video_list.mockResolvedValue([[entry("1"), entry("2")], 2]);

    const response = await video_list_route(
      new Request("http://localhost/api/video-list?page=1&per_page=10&order=desc"),
    );

    expect(state.service.get_paginated_video_list).toHaveBeenCalledWith(1, 10, SortOrder.DESC);
    expect(await payload(response)).toEqual({
      video: [
        { _id: "1", title: "Video 1" },
        { _id: "2", title: "Video 2" },
      ],
      total_video: 2,
      total_pages: 1,
      search: "",
    });
  });

  it("uses the search branch when a query is present", async () => {
    state.service.search_video_paginated.mockResolvedValue([[], 0]);

    const response = await video_list_route(
      new Request("http://localhost/api/video-list?search=trip&page=2&per_page=4&order=asc"),
    );

    expect(state.service.search_video_paginated).toHaveBeenCalledWith(
      "trip",
      null,
      "en",
      2,
      4,
      SortOrder.ASC,
    );
    expect(await payload(response)).toMatchObject({ total_video: 0, total_pages: 0, search: "trip" });
  });
});

describe("mutating video routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("creates a video and clears the vlog cache", async () => {
    state.service.add_video.mockResolvedValue("video-1");

    const response = await add_video_route(
      form_request("/admin/api/video-add", { title: JSON.stringify({ en: "Trip" }) }),
    );

    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({ message: VIDEO_ADD_MSG, video_id: "video-1" });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("vlog_");
  });

  it("clears the vlog cache after an update", async () => {
    state.service.update_video.mockResolvedValue(true);

    const response = await update_video_route(form_request("/admin/api/video-update/x"), "x");

    expect(await payload(response)).toEqual({ message: VIDEO_UPDATE_MSG });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("vlog_");
  });

  it("reports a failed update without clearing the cache", async () => {
    state.service.update_video.mockResolvedValue(false);

    const response = await update_video_route(form_request("/admin/api/video-update/x"), "x");

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ message: VIDEO_UPDATE_FAILED_ERROR });
    expect(state.clear_cache_by_prefix).not.toHaveBeenCalled();
  });

  it("deletes a video and reports missing entries", async () => {
    state.service.delete_video.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const deleted = await delete_video_route(form_request("/admin/api/video-delete/1"), "1");
    const missing = await delete_video_route(form_request("/admin/api/video-delete/2"), "2");

    expect(await payload(deleted)).toEqual({ message: VIDEO_DELETE_MSG });
    expect(missing.status).toBe(404);
    expect(await payload(missing)).toEqual({ message: VIDEO_NOT_FOUND_ERROR });
  });
});

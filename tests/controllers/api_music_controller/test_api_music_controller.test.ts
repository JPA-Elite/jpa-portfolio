import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_paginated_music_list: vi.fn(),
    add_music: vi.fn(),
    update_music: vi.fn(),
    delete_music: vi.fn(),
    get_category_counts: vi.fn(),
    get_total_music_count: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  music_service: () => state.service,
}));

import {
  add_music_route,
  delete_music_route,
  music_categories_route,
  music_list_route,
  update_music_route,
} from "@/Controllers/api/MusicController";
import { SortOrder } from "@/core/configurations";
import {
  MUSIC_ADD_MSG,
  MUSIC_DELETE_MSG,
  MUSIC_NOT_FOUND_ERROR,
  MUSIC_UPDATE_FAILED_ERROR,
  MUSIC_UPDATE_MSG,
} from "@/constants/messages";

function track(id: string): Record<string, unknown> {
  return { to_dict: () => ({ _id: id, title: `Track ${id}` }) };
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

describe("music_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("maps cover art and audio through the media proxy", async () => {
    vi.stubEnv("MEDIA_TOKEN_SECRET", "test-media-secret");
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
    const image = "https://res.cloudinary.com/test-cloud/image/upload/v1/music/cover.webp";
    const url = "https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3";
    state.service.get_paginated_music_list.mockResolvedValue([
      [{ to_dict: () => ({ _id: "1", title: "Track 1", image, url }) }],
      1,
    ]);

    const response = await music_list_route(new Request("http://localhost/api/music-list"));

    const data = await payload(response);
    expect(String(data.music[0].image).startsWith("/api/media/")).toBe(true);
    expect(String(data.music[0].url).startsWith("/api/media/")).toBe(true);
    vi.unstubAllEnvs();
  });

  it("passes paging, order, search and category to the service", async () => {
    state.service.get_paginated_music_list.mockResolvedValue([[track("1")], 21]);

    const response = await music_list_route(
      new Request(
        "http://localhost/api/music-list?page=3&per_page=10&order=asc&search=love&category=Pop",
      ),
    );

    expect(state.service.get_paginated_music_list).toHaveBeenCalledWith(
      3,
      10,
      SortOrder.ASC,
      "love",
      "Pop",
    );
    expect(await payload(response)).toEqual({
      music: [{ _id: "1", title: "Track 1" }],
      total_music: 21,
      total_pages: 3,
      page: 3,
      per_page: 10,
      search: "love",
      category: "Pop",
    });
  });
});

describe("mutating music routes", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("trims the stored fields and creates a track", async () => {
    state.service.add_music.mockResolvedValue("music-1");

    const response = await add_music_route(
      form_request("/admin/api/music-add", {
        title: "  Song  ",
        artist: " Artist ",
        category: " Pop ",
      }),
    );

    expect(state.service.add_music).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Song", artist: "Artist", category: "Pop" }),
    );
    expect(response.status).toBe(201);
    expect(await payload(response)).toEqual({ message: MUSIC_ADD_MSG, music_id: "music-1" });
  });

  it("returns the failure message when an update misses", async () => {
    state.service.update_music.mockResolvedValue(false);

    const response = await update_music_route(form_request("/admin/api/music-update/x"), "x");

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ message: MUSIC_UPDATE_FAILED_ERROR });
  });

  it("returns the success message when an update applies", async () => {
    state.service.update_music.mockResolvedValue(true);

    const response = await update_music_route(
      form_request("/admin/api/music-update/x", { title: "New" }),
      "x",
    );

    expect(await payload(response)).toEqual({ message: MUSIC_UPDATE_MSG });
  });

  it("reports a missing track on delete", async () => {
    state.service.delete_music.mockResolvedValue(false);

    const response = await delete_music_route(form_request("/admin/api/music-delete/x"), "x");

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ message: MUSIC_NOT_FOUND_ERROR });
  });

  it("deletes an existing track", async () => {
    state.service.delete_music.mockResolvedValue(true);

    const response = await delete_music_route(form_request("/admin/api/music-delete/x"), "x");

    expect(await payload(response)).toEqual({ message: MUSIC_DELETE_MSG });
  });
});

describe("music_categories_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("merges category counts with the total under All", async () => {
    state.service.get_category_counts.mockResolvedValue({ Pop: 4, "": 2 });
    state.service.get_total_music_count.mockResolvedValue(9);

    const response = await music_categories_route();

    const body = await payload(response);
    expect(body.counts).toEqual({ Pop: 4, All: 9 });
    expect(body.categories).not.toContain("");
  });
});

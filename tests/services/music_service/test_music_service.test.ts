import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  upload_file_to_cloudinary: vi.fn(),
  cleanup_uploaded_files: vi.fn(),
  exec: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

vi.mock("node:child_process", () => ({
  execFile: vi.fn(),
}));

vi.mock("node:util", () => ({
  promisify: () => state.exec,
}));

import { MusicService } from "@/Services/MusicService";
import { Music } from "@/Models/Music";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_music_by_id: vi.fn(),
    get_music_by_url: vi.fn(),
    get_paginated_music_list: vi.fn(),
    get_all_categories: vi.fn(),
    get_category_counts: vi.fn(),
    add_music: vi.fn(),
    update_music: vi.fn(),
    delete_music: vi.fn(),
    get_total_music_count: vi.fn(),
  };
}

function audio_file(name = "song.mp3"): File {
  return new File(["audio-bytes"], name, { type: "audio/mpeg" });
}

function image_file(name = "cover.png"): File {
  return new File(["image-bytes"], name, { type: "image/png" });
}

describe("MusicService", () => {
  let repo: ReturnType<typeof repository>;
  let service: MusicService;

  beforeEach(() => {
    repo = repository();
    service = new MusicService(repo as any);
    state.upload_file_to_cloudinary.mockReset();
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
    state.exec.mockReset();
    state.exec.mockResolvedValue({ stdout: "125.5\n", stderr: "" });
  });

  it("formats the probed duration", async () => {
    expect(await service.get_duration("song.mp3")).toBe("2:05");
  });

  it("returns null when probing fails", async () => {
    state.exec.mockRejectedValue(new Error("ffprobe missing"));

    expect(await service.get_duration("song.mp3")).toBeNull();
  });

  it("returns null for a non-numeric duration", async () => {
    state.exec.mockResolvedValue({ stdout: "N/A\n", stderr: "" });

    expect(await service.get_duration("song.mp3")).toBeNull();
  });

  it("extracts Spotify track info from the oembed title", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ title: "Song - Jane" }))),
    );

    expect(
      await service._extract_spotify_track_info("https://open.spotify.com/track/abc123"),
    ).toEqual(["Song", "Jane"]);
    vi.unstubAllGlobals();
  });

  it("returns nulls for an unsupported Spotify url or a failed lookup", async () => {
    expect(await service._extract_spotify_track_info("https://open.spotify.com/album/x")).toEqual([
      null,
      null,
    ]);

    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    expect(
      await service._extract_spotify_track_info("https://open.spotify.com/track/abc123"),
    ).toEqual([null, null]);
    vi.unstubAllGlobals();
  });

  it("maps paginated documents", async () => {
    repo.get_paginated_music_list.mockResolvedValue([[{ _id: "m1", title: "Song" }], 2]);

    const [items, total] = await service.get_paginated_music_list(1, 10, SortOrder.ASC, "song", "Pop");

    expect(repo.get_paginated_music_list).toHaveBeenCalledWith(1, 10, SortOrder.ASC, "song", "Pop");
    expect(items[0]).toBeInstanceOf(Music);
    expect(total).toBe(2);
  });

  it("creates a track without an audio file", async () => {
    repo.add_music.mockResolvedValue("m1");
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/cover.webp");

    const data: Record<string, any> = { title: "Song", image_file: image_file() };
    const id = await service.add_music(data);

    const stored = repo.add_music.mock.calls[0][0];
    expect(stored).toBeInstanceOf(Music);
    expect(stored.url).toBeNull();
    expect(stored.image).toBe("https://cloud/cover.webp");
    expect(stored.duration).toBeNull();
    expect(data.image_file).toBeUndefined();
    expect(id).toBe("m1");
  });

  it("uploads audio, reads its duration and clears temp files", async () => {
    repo.add_music.mockResolvedValue("m2");
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/song.mp3");

    await service.add_music({ title: "Song", music_file: audio_file(), category: "Pop" });

    const stored = repo.add_music.mock.calls[0][0];
    expect(stored.url).toBe("https://cloud/song.mp3");
    expect(stored.duration).toBe("2:05");
    expect(stored.category).toBe("Pop");
    expect(stored.lyrics).toBe("");
    expect(state.upload_file_to_cloudinary).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ folder: expect.any(String) }),
    );
  });

  it("returns false when updating a missing track", async () => {
    repo.get_music_by_id.mockResolvedValue(null);

    expect(await service.update_music("missing", { title: "New" })).toBe(false);
    expect(repo.update_music).not.toHaveBeenCalled();
  });

  it("keeps existing media when updating without files", async () => {
    repo.get_music_by_id.mockResolvedValue({
      _id: "m1",
      title: "Old",
      artist: "Jane",
      lyrics: "la",
      category: "Pop",
      url: "https://cloud/old.mp3",
      image: "https://cloud/old.webp",
      duration: "3:00",
    });
    repo.update_music.mockResolvedValue(true);

    await service.update_music("m1", { title: "New" });

    const stored = repo.update_music.mock.calls[0][1];
    expect(stored.title).toBe("New");
    expect(stored.artist).toBe("Jane");
    expect(stored.url).toBe("https://cloud/old.mp3");
    expect(stored.image).toBe("https://cloud/old.webp");
    expect(stored.duration).toBe("3:00");
  });

  it("replaces the audio and image uploads", async () => {
    repo.get_music_by_id.mockResolvedValue({
      _id: "m1",
      title: "Old",
      artist: "Jane",
      category: "Pop",
      url: "https://cloud/old.mp3",
      image: "https://cloud/old.webp",
    });
    repo.update_music.mockResolvedValue(true);
    state.upload_file_to_cloudinary
      .mockResolvedValueOnce("https://cloud/new.mp3")
      .mockResolvedValueOnce("https://cloud/new.webp");

    await service.update_music("m1", { music_file: audio_file(), image_file: image_file() });

    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith("https://cloud/old.mp3", null);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://cloud/old.webp");
    const stored = repo.update_music.mock.calls[0][1];
    expect(stored.url).toBe("https://cloud/new.mp3");
    expect(stored.image).toBe("https://cloud/new.webp");
    expect(stored.duration).toBe("2:05");
  });

  it("does not remove uploads when the update is stored", async () => {
    repo.get_music_by_id.mockResolvedValue({ _id: "m1", title: "Old", url: null, image: null });
    repo.update_music.mockResolvedValue(true);

    await service.update_music("m1", {});

    expect(state.cleanup_uploaded_files).not.toHaveBeenCalled();
  });

  it("deletes media and the document", async () => {
    repo.get_music_by_id.mockResolvedValue({
      _id: "m1",
      url: "https://cloud/song.mp3",
      image: "https://cloud/cover.webp",
    });
    repo.delete_music.mockResolvedValue(true);

    expect(await service.delete_music("m1")).toBe(true);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(
      "https://cloud/song.mp3",
      "https://cloud/cover.webp",
    );
  });

  it("returns false when deleting a missing track", async () => {
    repo.get_music_by_id.mockResolvedValue(null);

    expect(await service.delete_music("missing")).toBe(false);
    expect(state.cleanup_uploaded_files).not.toHaveBeenCalled();
  });

  it("delegates categories and total counts", async () => {
    repo.get_all_categories.mockResolvedValue(["Pop"]);
    repo.get_category_counts.mockResolvedValue({ Pop: 2 });
    repo.get_total_music_count.mockResolvedValue(3);

    expect(await service.get_all_categories()).toEqual(["Pop"]);
    expect(await service.get_category_counts()).toEqual({ Pop: 2 });
    expect(await service.get_total_music_count()).toBe(3);
  });
});

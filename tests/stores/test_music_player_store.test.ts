import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MUSIC_VIZ,
  MUSIC_ACTIVE_SONG_KEY,
  MUSIC_AUTOPLAY_KEY,
  MUSIC_DURATION_CACHE_KEY,
  MUSIC_SHUFFLE_KEY,
  use_music_player,
  type MusicTrack,
} from "@/stores/music-player";

const INITIAL = {
  tracks: [],
  votes: {},
  durations: {},
  categories: [],
  category_counts: {},
  category: "All",
  page: 1,
  total_pages: 1,
  total: null,
  loading: true,
  loaded: false,
  song: null,
  song_index: 0,
  is_playing: false,
  current_time: 0,
  duration: 0,
  volume: 100,
  autoplay: true,
  shuffle: false,
  voting_id: null,
  viz: { ...DEFAULT_MUSIC_VIZ },
};

function create_local_storage(seed: Record<string, string> = {}) {
  const entries = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
    clear: () => entries.clear(),
  };
}

function stub_window(seed: Record<string, string> = {}) {
  const localStorage = create_local_storage(seed);
  vi.stubGlobal("window", { localStorage });
  return localStorage;
}

function json_response(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

function track(id: string, title = `Track ${id}`): MusicTrack {
  return {
    id,
    title,
    artist: "Artist",
    url: `/audio/${id}.mp3`,
    image: `/images/${id}.jpg`,
    duration: null,
    lyrics: "",
    category: "All",
  };
}

describe("use_music_player", () => {
  const fetch_mock = vi.fn();

  beforeEach(() => {
    use_music_player.setState({ ...INITIAL, viz: { ...DEFAULT_MUSIC_VIZ } });
    fetch_mock.mockReset();
    vi.stubGlobal("fetch", fetch_mock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads a page of tracks and batches their votes", async () => {
    fetch_mock.mockImplementation((input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/api/music-like/counts/batch") {
        return Promise.resolve(
          json_response({
            items: { "1": { like_counts: 4, dislike_counts: 1, user_vote: true } },
          }),
        );
      }
      return Promise.resolve(
        json_response({
          music: [
            { id: "1", title: "First", artist: "A", url: "/1.mp3", category: "Rap" },
            { id: "2", title: "Second", artist: "B", url: "/2.mp3", category: "Rap" },
          ],
          total_music: 2,
          total_pages: 1,
          page: 1,
        }),
      );
    });

    const result = await use_music_player.getState().load({
      page: 1,
      search: "",
      category: "Rap",
    });
    await Promise.resolve();

    expect(result).toMatchObject({ page: 1, total: 2, total_pages: 1 });
    expect(fetch_mock).toHaveBeenCalledTimes(2);

    const list_url = new URL(String(fetch_mock.mock.calls[0][0]), "http://localhost");
    expect(list_url.pathname).toBe("/api/music-list");
    expect(list_url.searchParams.get("per_page")).toBe("10");
    expect(list_url.searchParams.get("category")).toBe("Rap");
    expect(list_url.searchParams.has("search")).toBe(false);

    const state = use_music_player.getState();
    expect(state.tracks.map((item) => item.id)).toEqual(["1", "2"]);
    expect(state.loading).toBe(false);
    expect(state.loaded).toBe(true);
    expect(state.votes["1"]).toEqual({
      like_counts: 4,
      dislike_counts: 1,
      user_vote: true,
    });
  });

  it("clears the tracks when the list request fails", async () => {
    use_music_player.setState({ tracks: [track("1")] });
    fetch_mock.mockResolvedValue(json_response({}, false));

    const result = await use_music_player.getState().load({
      page: 1,
      search: "",
      category: "All",
    });

    expect(result).toBeNull();
    expect(use_music_player.getState().tracks).toEqual([]);
    expect(use_music_player.getState().loading).toBe(false);
  });

  it("loads music categories and their counts", async () => {
    fetch_mock.mockResolvedValue(
      json_response({ categories: ["All", "Rock"], counts: { All: 12, Rock: 3 } }),
    );

    await use_music_player.getState().load_categories();

    expect(use_music_player.getState().categories).toEqual(["All", "Rock"]);
    expect(use_music_player.getState().category_counts).toEqual({ All: 12, Rock: 3 });
  });

  it("adds, updates and removes tracks in state", () => {
    const store = use_music_player.getState();

    store.add_track(track("1"));
    store.add_track(track("2"));
    store.add_track(track("2"));

    expect(use_music_player.getState().tracks).toHaveLength(2);
    expect(use_music_player.getState().total).toBe(2);

    store.update_track("1", { title: "Renamed" });
    expect(use_music_player.getState().tracks[0].title).toBe("Renamed");

    store.select_track(track("1"), 0);
    store.remove_track("1");

    expect(use_music_player.getState().tracks.map((item) => item.id)).toEqual(["2"]);
    expect(use_music_player.getState().song).toBeNull();
    expect(use_music_player.getState().total).toBe(1);
  });

  it("retrieves votes, updates one and removes it", async () => {
    fetch_mock.mockResolvedValue(
      json_response({
        items: {
          a: { like_counts: 1, dislike_counts: 2, user_vote: false },
          b: { like_counts: 3, dislike_counts: 0, user_vote: null },
        },
      }),
    );

    await use_music_player.getState().load_votes(["a", "b", "a"]);

    const batch_url = new URL(String(fetch_mock.mock.calls[0][0]), "http://localhost");
    expect(batch_url.searchParams.get("music_ids")).toBe("a,b");
    expect(use_music_player.getState().votes.b.like_counts).toBe(3);

    use_music_player.getState().update_vote("a", {
      like_counts: 2,
      dislike_counts: 1,
      user_vote: true,
    });
    expect(use_music_player.getState().votes.a.user_vote).toBe(true);

    use_music_player.getState().remove_vote("b");
    expect(use_music_player.getState().votes).not.toHaveProperty("b");
  });

  it("casts a vote and stores the fresh counts", async () => {
    fetch_mock.mockImplementation((input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/api/music-like/vote") {
        return Promise.resolve(json_response({ ok: true }));
      }
      return Promise.resolve(
        json_response({ like_counts: 9, dislike_counts: 0, user_vote: true }),
      );
    });

    await use_music_player.getState().cast_vote(track("1"), true);

    const vote_call = fetch_mock.mock.calls[0];
    expect(vote_call[1]).toMatchObject({ method: "POST" });
    expect(JSON.parse(String(vote_call[1].body))).toEqual({ music_id: "1", is_like: true });
    expect(use_music_player.getState().votes["1"]).toEqual({
      like_counts: 9,
      dislike_counts: 0,
      user_vote: true,
    });
    expect(use_music_player.getState().voting_id).toBeNull();
  });

  it("loads and writes the duration cache with the existing key", () => {
    const localStorage = stub_window({
      [MUSIC_DURATION_CACHE_KEY]: JSON.stringify({ "1": 120.5 }),
    });

    use_music_player.getState().load_duration_cache();
    expect(use_music_player.getState().durations).toEqual({ "1": 120.5 });

    use_music_player.getState().set_duration("2", 60);
    expect(JSON.parse(localStorage.getItem(MUSIC_DURATION_CACHE_KEY) ?? "{}")).toEqual({
      "1": 120.5,
      "2": 60,
    });

    use_music_player.getState().remove_duration("1");
    expect(JSON.parse(localStorage.getItem(MUSIC_DURATION_CACHE_KEY) ?? "{}")).toEqual({
      "2": 60,
    });
  });

  it("restores the stored active song id and persists selections", () => {
    const localStorage = stub_window({ [MUSIC_ACTIVE_SONG_KEY]: "b" });
    const tracks = [track("a"), track("b")];

    const restored = use_music_player.getState().restore_track(tracks);

    expect(restored?.id).toBe("b");
    expect(use_music_player.getState().song?.id).toBe("b");
    expect(use_music_player.getState().song_index).toBe(1);

    use_music_player.getState().select_track(tracks[0], 0);
    expect(localStorage.getItem(MUSIC_ACTIVE_SONG_KEY)).toBe("a");

    use_music_player.getState().clear_track();
    expect(localStorage.getItem(MUSIC_ACTIVE_SONG_KEY)).toBeNull();
    expect(use_music_player.getState().song).toBeNull();
  });

  it("falls back to a random track when nothing is stored", () => {
    stub_window();
    const tracks = [track("a"), track("b")];

    const restored = use_music_player.getState().restore_track(tracks);

    expect(tracks.some((item) => item.id === restored?.id)).toBe(true);
    expect(use_music_player.getState().song).not.toBeNull();
  });

  it("persists autoplay and shuffle under their existing keys", () => {
    const localStorage = stub_window();

    use_music_player.getState().set_autoplay(false);
    use_music_player.getState().set_shuffle(true);

    expect(localStorage.getItem(MUSIC_AUTOPLAY_KEY)).toBe("false");
    expect(localStorage.getItem(MUSIC_SHUFFLE_KEY)).toBe("true");

    use_music_player.getState().restore_preferences();
    expect(use_music_player.getState().autoplay).toBe(false);
    expect(use_music_player.getState().shuffle).toBe(true);
  });

  it("applies visualizer presets and custom values", () => {
    use_music_player.getState().set_viz_mode("Cyberpunk");
    expect(use_music_player.getState().viz).toMatchObject({ mode: "Cyberpunk", bars: 110 });

    use_music_player.getState().set_viz_value("bars", 64);
    expect(use_music_player.getState().viz).toMatchObject({ mode: "Custom", bars: 64 });

    use_music_player.getState().set_viz_off(true);
    expect(use_music_player.getState().viz.off).toBe(true);
  });
});

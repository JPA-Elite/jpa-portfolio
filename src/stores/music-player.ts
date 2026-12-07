"use client";

import { create } from "zustand";

export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  url: string;
  image: string;
  duration: number | string | null;
  lyrics: string;
  category: string;
};

export type MusicVote = {
  like_counts: number;
  dislike_counts: number;
  user_vote: boolean | null;
};

export type MusicVizConfig = {
  mode: string;
  freq: number;
  bass: number;
  treble: number;
  sensitivity: number;
  bars: number;
  speed: number;
  glow: number;
  smooth: number;
  off: boolean;
};

export type MusicVizKey =
  | "freq"
  | "bass"
  | "treble"
  | "sensitivity"
  | "bars"
  | "speed"
  | "glow"
  | "smooth";

export interface MusicListQuery {
  page: number;
  search: string;
  category: string;
}

export interface MusicListResult {
  tracks: MusicTrack[];
  page: number;
  total: number;
  total_pages: number;
}

export const MUSIC_PAGE_SIZE = 10;
export const MUSIC_ACTIVE_SONG_KEY = "musicPageActiveSongId";
export const MUSIC_DURATION_CACHE_KEY = "audioDurationCache";
export const MUSIC_AUTOPLAY_KEY = "autoplay";
export const MUSIC_SHUFFLE_KEY = "musicShuffle";

export const DEFAULT_MUSIC_VIZ: MusicVizConfig = {
  mode: "Neon Wave",
  freq: 196,
  bass: 10,
  treble: 8,
  sensitivity: 125,
  bars: 72,
  speed: 10,
  glow: 14,
  smooth: 70,
  off: false,
};

export const MUSIC_VIZ_PRESETS: Record<string, Partial<MusicVizConfig>> = {
  Disco: { bars: 80, speed: 16, glow: 20, sensitivity: 115, smooth: 65, bass: 16, treble: 11 },
  Jazz: { bars: 56, speed: 7, glow: 8, sensitivity: 135, smooth: 82, bass: 8, treble: 9 },
  "Neon Wave": { bars: 72, speed: 10, glow: 14, sensitivity: 125, smooth: 70, bass: 10, treble: 8 },
  Cyberpunk: { bars: 110, speed: 18, glow: 24, sensitivity: 105, smooth: 56, bass: 18, treble: 16 },
  "Lo-fi": { bars: 48, speed: 4, glow: 6, sensitivity: 140, smooth: 88, bass: 6, treble: 4 },
  EDM: { bars: 96, speed: 20, glow: 26, sensitivity: 95, smooth: 52, bass: 22, treble: 12 },
  Chill: { bars: 60, speed: 6, glow: 10, sensitivity: 130, smooth: 84, bass: 9, treble: 6 },
};

export const MUSIC_VIZ_COLORS: Record<string, string> = {
  Disco: "#ff2ad4",
  Jazz: "#f3d59e",
  "Neon Wave": "#27d9ff",
  Cyberpunk: "#8e63ff",
  "Lo-fi": "#90b0c5",
  EDM: "#26ff7f",
  Chill: "#7fd0ff",
  Custom: "#ffffff",
};

interface MusicPlayerState {
  tracks: MusicTrack[];
  votes: Record<string, MusicVote>;
  durations: Record<string, number>;
  categories: string[];
  category_counts: Record<string, number>;
  category: string;
  page: number;
  total_pages: number;
  total: number | null;
  loading: boolean;
  loaded: boolean;
  song: MusicTrack | null;
  song_index: number;
  is_playing: boolean;
  current_time: number;
  duration: number;
  volume: number;
  autoplay: boolean;
  shuffle: boolean;
  voting_id: string | null;
  viz: MusicVizConfig;
  load: (query: MusicListQuery) => Promise<MusicListResult | null>;
  set_tracks: (tracks: MusicTrack[]) => void;
  add_track: (track: MusicTrack) => void;
  update_track: (id: string, patch: Partial<MusicTrack>) => void;
  remove_track: (id: string) => void;
  load_categories: () => Promise<void>;
  set_categories: (categories: string[], counts: Record<string, number>) => void;
  set_category: (category: string) => void;
  load_votes: (ids: string[]) => Promise<void>;
  set_votes: (votes: Record<string, MusicVote>) => void;
  update_vote: (id: string, vote: MusicVote) => void;
  remove_vote: (id: string) => void;
  cast_vote: (track: MusicTrack, is_like: boolean) => Promise<void>;
  load_duration_cache: () => void;
  set_duration: (key: string, seconds: number) => void;
  remove_duration: (key: string) => void;
  select_track: (track: MusicTrack, index: number) => void;
  clear_track: () => void;
  saved_track_id: () => string;
  restore_track: (tracks: MusicTrack[]) => MusicTrack | null;
  set_is_playing: (is_playing: boolean) => void;
  set_current_time: (current_time: number) => void;
  set_media_duration: (duration: number) => void;
  set_volume: (volume: number) => void;
  restore_preferences: () => void;
  set_autoplay: (autoplay: boolean) => void;
  set_shuffle: (shuffle: boolean) => void;
  set_viz: (viz: MusicVizConfig) => void;
  set_viz_mode: (mode: string) => void;
  set_viz_value: (key: MusicVizKey, value: number) => void;
  set_viz_off: (off: boolean) => void;
}

function read_storage(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write_storage(key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function remove_storage(key: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    return;
  }
}

function music_track(raw: Record<string, unknown>): MusicTrack {
  return {
    id: String(raw.id ?? ""),
    title: String(raw.title ?? ""),
    artist: String(raw.artist ?? ""),
    url: String(raw.url ?? ""),
    image: String(raw.image ?? ""),
    duration: (raw.duration as number | string | null) ?? null,
    lyrics: typeof raw.lyrics === "string" ? raw.lyrics : "",
    category: String(raw.category ?? "All"),
  };
}

function read_json_payload(payload: unknown): Record<string, unknown> {
  if (payload && typeof payload === "object") {
    return payload as Record<string, unknown>;
  }
  return {};
}

function music_vote(value: unknown): MusicVote {
  const entry = read_json_payload(value);
  return {
    like_counts: Number(entry.like_counts ?? 0),
    dislike_counts: Number(entry.dislike_counts ?? 0),
    user_vote: entry.user_vote === true ? true : entry.user_vote === false ? false : null,
  };
}

function read_duration_cache(): Record<string, number> {
  const raw = read_storage(MUSIC_DURATION_CACHE_KEY);
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

export const use_music_player = create<MusicPlayerState>((set, get) => {
  let request_id = 0;

  return {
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
    load: async ({ page, search, category }) => {
      const id = ++request_id;
      set({ loading: true });

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("per_page", String(MUSIC_PAGE_SIZE));
      if (search) {
        params.set("search", search);
      }
      if (category && category !== "All") {
        params.set("category", category);
      }

      try {
        const response = await fetch(`/api/music-list?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Music list failed: ${response.status}`);
        }
        const payload = read_json_payload(await response.json());
        if (id !== request_id) {
          return null;
        }
        const tracks = Array.isArray(payload.music)
          ? (payload.music as Record<string, unknown>[]).map(music_track)
          : [];
        const total = Number(payload.total_music ?? 0);
        const total_pages = Math.max(1, Number(payload.total_pages ?? 1));
        const resolved_page = Math.max(1, Number(payload.page ?? page));

        set({
          tracks,
          total,
          total_pages,
          page: resolved_page,
          category,
          loading: false,
          loaded: true,
        });
        void get().load_votes(tracks.map((track) => track.id));
        return { tracks, page: resolved_page, total, total_pages };
      } catch {
        if (id !== request_id) {
          return null;
        }
        set({ tracks: [], loading: false, loaded: true });
        return null;
      }
    },
    set_tracks: (tracks) => set({ tracks }),
    add_track: (track) =>
      set((state) =>
        state.tracks.some((item) => item.id === track.id)
          ? state
          : { tracks: [...state.tracks, track], total: (state.total ?? 0) + 1 },
      ),
    update_track: (id, patch) =>
      set((state) => ({
        tracks: state.tracks.map((track) => (track.id === id ? { ...track, ...patch } : track)),
        song: state.song?.id === id ? { ...state.song, ...patch } : state.song,
      })),
    remove_track: (id) =>
      set((state) => ({
        tracks: state.tracks.filter((track) => track.id !== id),
        song: state.song?.id === id ? null : state.song,
        total: state.total === null ? null : Math.max(0, state.total - 1),
      })),
    load_categories: async () => {
      try {
        const response = await fetch("/api/music-categories");
        if (!response.ok) {
          return;
        }
        const payload = read_json_payload(await response.json());
        const categories = Array.isArray(payload.categories)
          ? payload.categories.map(String)
          : ["All"];
        const counts = read_json_payload(payload.counts);
        const category_counts: Record<string, number> = {};
        for (const [key, value] of Object.entries(counts)) {
          category_counts[key] = Number(value ?? 0);
        }
        set({ categories, category_counts });
      } catch {
        void 0;
      }
    },
    set_categories: (categories, counts) => set({ categories, category_counts: counts }),
    set_category: (category) => set({ category }),
    load_votes: async (ids) => {
      const unique = Array.from(new Set(ids.filter(Boolean)));
      if (!unique.length) {
        return;
      }
      try {
        const params = new URLSearchParams({ music_ids: unique.join(",") });
        const response = await fetch(`/api/music-like/counts/batch?${params.toString()}`);
        if (!response.ok) {
          return;
        }
        const payload = read_json_payload(await response.json());
        const items = read_json_payload(payload.items);
        const entries: Record<string, MusicVote> = {};
        for (const [id, value] of Object.entries(items)) {
          entries[id] = music_vote(value);
        }
        get().set_votes(entries);
      } catch {
        void 0;
      }
    },
    set_votes: (votes) =>
      set((state) => ({ votes: { ...state.votes, ...votes } })),
    update_vote: (id, vote) =>
      set((state) => ({ votes: { ...state.votes, [id]: vote } })),
    remove_vote: (id) =>
      set((state) => {
        if (!(id in state.votes)) {
          return state;
        }
        const next = { ...state.votes };
        delete next[id];
        return { votes: next };
      }),
    cast_vote: async (track, is_like) => {
      if (get().voting_id) {
        return;
      }
      set({ voting_id: track.id });
      try {
        const vote_response = await fetch("/api/music-like/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ music_id: track.id, is_like }),
        });
        if (!vote_response.ok) {
          throw new Error("Vote failed");
        }
        const params = new URLSearchParams({ music_id: track.id });
        const counts_response = await fetch(`/api/music-like/counts?${params.toString()}`);
        if (counts_response.ok) {
          get().update_vote(track.id, music_vote(await counts_response.json()));
        }
      } catch {
        window.notify?.("Failed to update your vote.", "error");
      } finally {
        set({ voting_id: null });
      }
    },
    load_duration_cache: () => {
      const durations = read_duration_cache();
      set({ durations });
    },
    set_duration: (key, seconds) =>
      set((state) => {
        const durations = { ...state.durations, [key]: seconds };
        write_storage(MUSIC_DURATION_CACHE_KEY, JSON.stringify(durations));
        return { durations };
      }),
    remove_duration: (key) =>
      set((state) => {
        if (!(key in state.durations)) {
          return state;
        }
        const durations = { ...state.durations };
        delete durations[key];
        write_storage(MUSIC_DURATION_CACHE_KEY, JSON.stringify(durations));
        return { durations };
      }),
    select_track: (track, index) => {
      write_storage(MUSIC_ACTIVE_SONG_KEY, track.id);
      set({
        song: track,
        song_index: index,
        current_time: 0,
        duration: typeof track.duration === "number" ? track.duration : 0,
      });
    },
    clear_track: () => {
      remove_storage(MUSIC_ACTIVE_SONG_KEY);
      set({ song: null, song_index: 0, current_time: 0, duration: 0, is_playing: false });
    },
    saved_track_id: () => read_storage(MUSIC_ACTIVE_SONG_KEY) ?? "",
    restore_track: (tracks) => {
      const stored_id = get().saved_track_id();
      const index = stored_id ? tracks.findIndex((track) => track.id === stored_id) : -1;
      if (index >= 0) {
        get().select_track(tracks[index], index);
        return tracks[index];
      }
      if (!tracks.length) {
        return null;
      }
      const random = Math.floor(Math.random() * tracks.length);
      get().select_track(tracks[random], random);
      return tracks[random];
    },
    set_is_playing: (is_playing) => set({ is_playing }),
    set_current_time: (current_time) => set({ current_time }),
    set_media_duration: (duration) => set({ duration }),
    set_volume: (volume) => set({ volume }),
    restore_preferences: () => {
      set({
        autoplay: read_storage(MUSIC_AUTOPLAY_KEY) !== "false",
        shuffle: read_storage(MUSIC_SHUFFLE_KEY) === "true",
      });
    },
    set_autoplay: (autoplay) => {
      write_storage(MUSIC_AUTOPLAY_KEY, String(autoplay));
      set({ autoplay });
    },
    set_shuffle: (shuffle) => {
      write_storage(MUSIC_SHUFFLE_KEY, String(shuffle));
      set({ shuffle });
    },
    set_viz: (viz) => set({ viz }),
    set_viz_mode: (mode) =>
      set((state) => {
        const preset = MUSIC_VIZ_PRESETS[mode];
        if (mode === "Custom" || !preset) {
          return { viz: { ...state.viz, mode } };
        }
        return { viz: { ...state.viz, mode, ...preset } };
      }),
    set_viz_value: (key, value) =>
      set((state) => ({ viz: { ...state.viz, mode: "Custom", [key]: value } })),
    set_viz_off: (off) => set((state) => ({ viz: { ...state.viz, off } })),
  };
});

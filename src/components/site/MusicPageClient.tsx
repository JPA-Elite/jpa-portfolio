"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NO_PROJECT_IMAGE } from "@/core/configurations";
import { SITE_EMAIL, SITE_LINKS, SITE_PHONE_HREF } from "@/constants/site";
import { ConfirmModal } from "@/components/site/Overlays";
import { ToastHost } from "@/components/site/ToastHost";
import {
  MUSIC_PAGE_SIZE,
  MUSIC_VIZ_COLORS as VIZ_COLORS,
  use_music_player,
  type MusicTrack,
  type MusicVizConfig,
  type MusicVizKey,
} from "@/stores/music-player";

type Track = MusicTrack;

type LyricLine = { time: number; text: string };

type VizConfig = MusicVizConfig;

type VizNumberKey = MusicVizKey;

const COVER_ART = NO_PROJECT_IMAGE;

const ITEMS_PER_PAGE = MUSIC_PAGE_SIZE;
const LRC_TIME_RE = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

const CATEGORY_ICONS: Record<string, string> = {
  All: "🎵",
  Rap: "🎤",
  "Love Song": "💖",
  Pop: "🎧",
  "R&B": "🕺",
  Rock: "🎸",
  Chill: "🌊",
  Party: "🎉",
  Workout: "💪",
  Mood: "😌",
  Focus: "🎯",
};

const SOCIALS: ReadonlyArray<readonly [string, string, string]> = [
  ["logo-facebook", "Facebook", SITE_LINKS.facebook],
  ["logo-linkedin", "LinkedIn", SITE_LINKS.linkedin],
  ["logo-github", "GitHub", SITE_LINKS.github],
  ["mail-outline", "Email", `mailto:${SITE_EMAIL}`],
  ["call-outline", "Call", SITE_PHONE_HREF],
];

function is_mobile_device(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.innerWidth <= 768;
}

function format_time(value: number | string | null | undefined): string {
  if (typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value)) {
    return value;
  }
  const seconds = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${rest}`;
}

function parse_lrc(raw: string): { is_lrc: boolean; lines: LyricLine[] } {
  if (!raw.trim() || !/\[\d{1,2}:\d{1,2}/.test(raw)) {
    return { is_lrc: false, lines: [] };
  }
  const lines: LyricLine[] = [];
  for (const row of raw.split(/\r\n|\r|\n/)) {
    const times: number[] = [];
    let match: RegExpExecArray | null = null;
    LRC_TIME_RE.lastIndex = 0;
    while ((match = LRC_TIME_RE.exec(row)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = Number(match[3] ? match[3].padEnd(3, "0") : "0") / 1000;
      times.push(minutes * 60 + seconds + fraction);
    }
    const text = row.replace(LRC_TIME_RE, "").trim();
    if (!times.length) {
      continue;
    }
    for (const time of times) {
      lines.push({ time, text });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  return { is_lrc: true, lines };
}

function audio_source(track: Track): string {
  return track.url;
}

function duration_key(track: Track): string {
  return String(track.id || track.url);
}

function to_nearest_fft(value: number): number {
  const clamped = Math.min(32768, Math.max(32, Number(value) || 256));
  return 2 ** Math.round(Math.log2(clamped));
}

function load_audio_duration(url: string): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !url) {
      resolve(0);
      return;
    }
    const audio = new Audio();
    audio.preload = "metadata";
    let settled = false;
    const finish = (value: number) => {
      if (settled) {
        return;
      }
      settled = true;
      audio.removeAttribute("src");
      audio.load();
      resolve(value);
    };
    audio.addEventListener("loadedmetadata", () => {
      finish(Number.isFinite(audio.duration) ? audio.duration : 0);
    });
    audio.addEventListener("error", () => finish(0));
    window.setTimeout(() => finish(0), 5000);
    audio.src = url;
  });
}

export function MusicPageClient() {
  const audio_ref = useRef<HTMLAudioElement>(null);
  const album_ref = useRef<HTMLDivElement>(null);
  const canvas_ref = useRef<HTMLCanvasElement>(null);
  const progress_ref = useRef<HTMLDivElement>(null);
  const search_ref = useRef<HTMLInputElement>(null);
  const sidebar_ref = useRef<HTMLDivElement>(null);
  const sidebar_toggle_ref = useRef<HTMLDivElement>(null);
  const desktop_media_ref = useRef<HTMLLIElement>(null);
  const social_ref = useRef<HTMLDivElement>(null);
  const active_lyric_ref = useRef<HTMLDivElement>(null);
  const item_refs = useRef(new Map<string, HTMLDivElement>());
  const pending_durations_ref = useRef(new Set<string>());
  const booted_ref = useRef(false);

    const query_ref = useRef("");


  const shuffle_queue_ref = useRef<number[]>([]);
  const shuffle_history_ref = useRef<number[]>([]);
  const shuffle_context_ref = useRef("");

  const audio_ctx_ref = useRef<AudioContext | null>(null);
  const analyser_ref = useRef<AnalyserNode | null>(null);
  const bass_filter_ref = useRef<BiquadFilterNode | null>(null);
  const treble_filter_ref = useRef<BiquadFilterNode | null>(null);
  const canvas_ctx_ref = useRef<CanvasRenderingContext2D | null>(null);
  const data_ref = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const raf_ref = useRef<number | null>(null);
  const running_ref = useRef(false);

  const {
    tracks,
    votes,
    durations,
    categories,
    category_counts,
    category,
    page,
    total_pages,
    total,
    loading,
    song,
    is_playing,
    current_time,
    duration,
    volume,
    autoplay,
    shuffle,
    voting_id,
    viz,
  } = use_music_player();
  const [categories_collapsed, set_categories_collapsed] = useState(true);
  const [list_hidden, set_list_hidden] = useState(false);
  const [lyrics_open, set_lyrics_open] = useState(false);
  const [copy_visible, set_copy_visible] = useState(false);
  const [viz_open, set_viz_open] = useState(false);
  const [fullscreen, set_fullscreen] = useState(false);
  const [is_mobile, set_is_mobile] = useState(false);
  const [dragging, set_dragging] = useState(false);
  const [sidebar_open, set_sidebar_open] = useState(false);
  const [mobile_media_open, set_mobile_media_open] = useState(false);
  const [desktop_media_open, set_desktop_media_open] = useState(false);
  const [social_open, set_social_open] = useState(false);

  const lyrics_song = tracks.length ? song : null;

  const lyrics_data = useMemo(() => {
    const raw = typeof lyrics_song?.lyrics === "string" ? lyrics_song.lyrics.trim() : "";
    if (!raw) {
      return { raw: "", is_lrc: false, lines: [] as LyricLine[] };
    }
    return { raw, ...parse_lrc(raw) };
  }, [lyrics_song]);

  const lyric_lines = useMemo(() => {
    if (!lyrics_data.raw || (lyrics_data.is_lrc && !lyrics_data.lines.length)) {
      return [] as LyricLine[];
    }
    if (lyrics_data.is_lrc) {
      return lyrics_data.lines;
    }
    return lyrics_data.raw
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .map((text) => ({ time: Number.NaN, text }));
  }, [lyrics_data]);

  const lyrics_empty_text = !lyrics_song
    ? "Select a song to view lyrics."
    : lyric_lines.length
      ? ""
      : "No lyrics added for this song yet.";

  const active_lyric = useMemo(() => {
    if (!lyrics_data.is_lrc || !lyrics_data.lines.length) {
      return -1;
    }
    let index = -1;
    for (let position = 0; position < lyrics_data.lines.length; position++) {
      if (lyrics_data.lines[position].time <= current_time) {
        index = position;
      } else {
        break;
      }
    }
    return index;
  }, [lyrics_data, current_time]);

  const progress_percent = useMemo(() => {
    if (!duration || !Number.isFinite(duration)) {
      return 0;
    }
    const ratio = (current_time / duration) * 100;
    return Number.isFinite(ratio) ? Math.min(Math.max(ratio, 0), 100) : 0;
  }, [current_time, duration]);

  const resize_canvas = useCallback(() => {
    const canvas = canvas_ref.current;
    if (!canvas) {
      return;
    }
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width > 0) {
      canvas.width = width;
    }
    if (height > 0) {
      canvas.height = height;
    }
  }, []);

  const ensure_visualizer = useCallback(() => {
    const canvas = canvas_ref.current;
    const audio = audio_ref.current;
    if (!canvas || !audio) {
      return;
    }
    if (!audio_ctx_ref.current) {
      const audio_window = window as unknown as { webkitAudioContext?: typeof AudioContext };
      const AudioContextCtor = window.AudioContext ?? audio_window.webkitAudioContext;
      if (!AudioContextCtor) {
        return;
      }
      const context = new AudioContextCtor();
      const source = context.createMediaElementSource(audio);
      const analyser = context.createAnalyser();
      const bass = context.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 200;
      const treble = context.createBiquadFilter();
      treble.type = "highshelf";
      treble.frequency.value = 2200;
      source.connect(analyser);
      analyser.connect(bass);
      bass.connect(treble);
      treble.connect(context.destination);
      audio_ctx_ref.current = context;
      analyser_ref.current = analyser;
      bass_filter_ref.current = bass;
      treble_filter_ref.current = treble;
    }
    if (!canvas_ctx_ref.current) {
      canvas_ctx_ref.current = canvas.getContext("2d");
    }
    resize_canvas();
  }, [resize_canvas]);

  const draw_frame = useCallback(() => {
    const analyser = analyser_ref.current;
    const context = canvas_ctx_ref.current;
    const canvas = canvas_ref.current;
    if (!running_ref.current || !analyser || !context || !canvas) {
      return;
    }
    raf_ref.current = window.requestAnimationFrame(draw_frame);
    const config = use_music_player.getState().viz;
    if (config.off) {
      return;
    }
    const next_fft = to_nearest_fft(config.freq * 2);
    if (analyser.fftSize !== next_fft) {
      analyser.fftSize = next_fft;
    }
    const buffer_length = analyser.frequencyBinCount;
    if (!data_ref.current || data_ref.current.length !== buffer_length) {
      data_ref.current = new Uint8Array(new ArrayBuffer(buffer_length));
    }
    analyser.getByteFrequencyData(data_ref.current);
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) {
      return;
    }
    const beat = data_ref.current.slice(0, 20).reduce((sum, value) => sum + value, 0) / 20;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "rgba(7,9,22,0.18)";
    context.fillRect(0, 0, width, height);
    context.shadowBlur = config.glow + beat / 20;
    context.fillStyle = VIZ_COLORS[config.mode] ?? "#27d9ff";
    context.shadowColor = context.fillStyle;
    const count = Math.max(8, config.bars);
    const step = Math.max(1, Math.floor(buffer_length / count));
    const bar_width = Math.max(2, width / count - 2);
    for (let index = 0; index < count; index++) {
      const value = (data_ref.current[index * step] / 255) * (height * 0.74) * (config.sensitivity / 100);
      const wave = Math.sin(config.speed * 0.012 * (index + 1) + index * 0.24) * (config.speed * 0.6);
      context.fillRect(index * (bar_width + 2), height - value - wave, bar_width, value + Math.max(0, wave));
    }
  }, []);

  const start_visualizer = useCallback(() => {
    if (use_music_player.getState().viz.off) {
      return;
    }
    ensure_visualizer();
    const context = audio_ctx_ref.current;
    if (context && context.state === "suspended") {
      void context.resume();
    }
    if (!running_ref.current) {
      running_ref.current = true;
      draw_frame();
    }
  }, [draw_frame, ensure_visualizer]);

  const stop_visualizer = useCallback(() => {
    running_ref.current = false;
    if (raf_ref.current !== null) {
      window.cancelAnimationFrame(raf_ref.current);
      raf_ref.current = null;
    }
  }, []);

  const update_url = useCallback((next_page: number, next_search: string, push: boolean) => {
    if (typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    if (next_search) {
      url.searchParams.set("search", next_search);
    } else {
      url.searchParams.delete("search");
    }
    if (next_page > 1) {
      url.searchParams.set("page", String(next_page));
    } else {
      url.searchParams.delete("page");
    }
    url.searchParams.set("per_page", String(ITEMS_PER_PAGE));
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next === current) {
      return;
    }
    window.history[push ? "pushState" : "replaceState"](window.history.state, "", next);
  }, []);

  const load_list = useCallback(
    async (next_page: number, next_search: string, next_category: string, push: boolean) => {
      const result = await use_music_player.getState().load({
        page: next_page,
        search: next_search,
        category: next_category,
      });
      if (!result) {
        return null;
      }
      query_ref.current = next_search;
      update_url(result.page, next_search, push);
      if (!result.tracks.length) {
        set_lyrics_open(false);
      }
      return result;
    },
    [update_url],
  );

  const load_categories = useCallback(() => use_music_player.getState().load_categories(), []);

  const shuffle_context_key = useCallback(
    () => `${query_ref.current}::${Number(use_music_player.getState().total ?? 0)}`,
    [],
  );

  const reset_shuffle_queue = useCallback(
    (exclude: number) => {
      const total_count = Number(use_music_player.getState().total ?? 0);
      shuffle_context_ref.current = shuffle_context_key();
      const queue: number[] = [];
      for (let index = 0; index < total_count; index++) {
        if (index !== exclude) {
          queue.push(index);
        }
      }
      for (let index = queue.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [queue[index], queue[swap]] = [queue[swap], queue[index]];
      }
      shuffle_queue_ref.current = queue;
    },
    [shuffle_context_key],
  );

  const ensure_shuffle_queue = useCallback(
    (exclude: number) => {
      const key = shuffle_context_key();
      if (shuffle_context_ref.current !== key) {
        shuffle_history_ref.current = [];
      }
      if (shuffle_context_ref.current !== key || !shuffle_queue_ref.current.length) {
        reset_shuffle_queue(exclude);
      }
    },
    [reset_shuffle_queue, shuffle_context_key],
  );

  const mark_global_played = useCallback(
    (global_index: number) => {
      if (global_index < 0) {
        return;
      }
      if (shuffle_context_ref.current !== shuffle_context_key()) {
        return;
      }
      if (!shuffle_queue_ref.current.length) {
        return;
      }
      shuffle_queue_ref.current = shuffle_queue_ref.current.filter((index) => index !== global_index);
    },
    [shuffle_context_key],
  );

  const get_current_global_index = useCallback(() => {
    const state = use_music_player.getState();
    return (Math.max(1, state.page) - 1) * ITEMS_PER_PAGE + state.song_index;
  }, []);

  const get_next_shuffle_index = useCallback(() => {
    const current = get_current_global_index();
    ensure_shuffle_queue(current);
    if (!shuffle_queue_ref.current.length) {
      return current;
    }
    return shuffle_queue_ref.current.shift() ?? current;
  }, [ensure_shuffle_queue, get_current_global_index]);

  const play_track = useCallback(
    (track: Track, index: number, should_play: boolean) => {
      use_music_player.getState().select_track(track, index);
      const audio = audio_ref.current;
      if (audio) {
        const source = audio_source(track);
        if (source && audio.getAttribute("src") !== source) {
          audio.src = source;
        }
        if (should_play) {
          const promise = audio.play();
          if (promise && typeof promise.catch === "function") {
            promise.catch(() => {});
          }
        }
      }
      if (should_play) {
        start_visualizer();
        set_categories_collapsed(true);
      }
      mark_global_played((use_music_player.getState().page - 1) * ITEMS_PER_PAGE + index);
    },
    [mark_global_played, start_visualizer],
  );

  const play_global_index = useCallback(
    async (global_index: number, record_history: boolean) => {
      const total_count = use_music_player.getState().total ?? 0;
      if (global_index < 0 || global_index >= total_count) {
        return;
      }
      if (record_history && use_music_player.getState().shuffle) {
        const current = get_current_global_index();
        if (current >= 0 && current !== global_index) {
          const history = shuffle_history_ref.current;
          if (history[history.length - 1] !== current) {
            history.push(current);
          }
        }
      }
      const target_page = Math.floor(global_index / ITEMS_PER_PAGE) + 1;
      const target_local = global_index % ITEMS_PER_PAGE;
      let items = use_music_player.getState().tracks;
      if (target_page !== use_music_player.getState().page) {
        const result = await load_list(
          target_page,
          query_ref.current,
          use_music_player.getState().category,
          false,
        );
        if (!result) {
          return;
        }
        items = result.tracks;
      }
      if (!items.length) {
        return;
      }
      const index = Math.min(target_local, items.length - 1);
      play_track(items[index], index, true);
    },
    [get_current_global_index, load_list, play_track],
  );

  const next_song = useCallback(async () => {
    const { total: total_count, tracks: current_tracks, shuffle: shuffle_on } =
      use_music_player.getState();
    if (!total_count || !current_tracks.length) {
      return;
    }
    if (shuffle_on) {
      await play_global_index(get_next_shuffle_index(), true);
      return;
    }
    const current = get_current_global_index();
    await play_global_index(current >= total_count - 1 ? 0 : current + 1, false);
  }, [get_current_global_index, get_next_shuffle_index, play_global_index]);

  const prev_song = useCallback(async () => {
    const { tracks: current_tracks, shuffle: shuffle_on } = use_music_player.getState();
    const total_count = use_music_player.getState().total ?? 0;
    if (!current_tracks.length) {
      return;
    }
    if (shuffle_on) {
      const previous = shuffle_history_ref.current.pop();
      if (typeof previous === "number" && previous >= 0) {
        await play_global_index(previous, false);
      }
      return;
    }
    if (total_count <= 0) {
      return;
    }
    const current = get_current_global_index();
    await play_global_index(current <= 0 ? total_count - 1 : current - 1, false);
  }, [get_current_global_index, play_global_index]);

  const toggle_play = useCallback(() => {
    const audio = audio_ref.current;
    if (!audio || !use_music_player.getState().song) {
      return;
    }
    if (audio.paused) {
      const promise = audio.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {});
      }
      start_visualizer();
      return;
    }
    audio.pause();
  }, [start_visualizer]);

  const handle_ended = useCallback(() => {
    const state = use_music_player.getState();
    if (!state.autoplay) {
      return;
    }
    if (state.shuffle) {
      void play_global_index(get_next_shuffle_index(), true);
      return;
    }
    if (state.song_index >= state.tracks.length - 1 && state.page < state.total_pages) {
      void (async () => {
        const result = await load_list(
          state.page + 1,
          query_ref.current,
          state.category,
          false,
        );
        if (result && result.tracks.length) {
          play_track(result.tracks[0], 0, true);
        }
      })();
      return;
    }
    void next_song();
  }, [get_next_shuffle_index, load_list, next_song, play_global_index, play_track]);

  const cast_vote = useCallback(
    (track: Track, is_like: boolean) => use_music_player.getState().cast_vote(track, is_like),
    [],
  );

  const download_song = useCallback(() => {
    const src = audio_ref.current?.getAttribute("src") ?? "";
    if (!src) {
      window.notify?.("No song is currently loaded.", "warning");
      return;
    }
    window.openConfirmModal?.({
      title: "Download Song",
      message: "Do you want to download this song? The file will open in a new tab.",
      confirmText: "Download",
      onConfirm: () => {
        let actual_url = src;
        const match = src.match(/[?&]url=([^&]+)/);
        if (match) {
          actual_url = decodeURIComponent(match[1]);
        }
        if (actual_url.includes("/api/media/")) {
          const absolute = actual_url.startsWith("http")
            ? actual_url
            : new URL(actual_url, window.location.origin).href;
          const joiner = absolute.includes("?") ? "&" : "?";
          window.open(`${absolute}${joiner}download=1`, "_blank");
          return;
        }
        window.open(`/api/download_song?url=${encodeURIComponent(actual_url)}`, "_blank");
      },
    });
  }, []);

  const copy_link = useCallback(() => {
    const text = audio_ref.current?.src ?? "";
    if (!text) {
      window.notify?.("No song is currently loaded.", "warning");
      return;
    }
    const show_popup = () => {
      if (is_mobile_device()) {
        return;
      }
      set_copy_visible(true);
      window.setTimeout(() => set_copy_visible(false), 1500);
    };
    const fallback = () => {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        show_popup();
      } catch {
        window.notify?.("Failed to copy the link.", "error");
      }
      document.body.removeChild(textarea);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(show_popup).catch(fallback);
      return;
    }
    fallback();
  }, []);

  const seek_at_client_x = useCallback((client_x: number) => {
    const bar = progress_ref.current;
    const audio = audio_ref.current;
    if (!bar || !audio) {
      return;
    }
    const total_duration = audio.duration;
    if (!Number.isFinite(total_duration) || total_duration <= 0) {
      return;
    }
    const rect = bar.getBoundingClientRect();
    if (!rect.width) {
      return;
    }
    const ratio = Math.min(Math.max((client_x - rect.left) / rect.width, 0), 1);
    audio.currentTime = ratio * total_duration;
  }, []);

  const toggle_autoplay = useCallback(() => {
    use_music_player.getState().set_autoplay(!use_music_player.getState().autoplay);
  }, []);

  const toggle_shuffle = useCallback(() => {
    const next = !use_music_player.getState().shuffle;
    use_music_player.getState().set_shuffle(next);
    shuffle_history_ref.current = [];
    if (next) {
      reset_shuffle_queue(get_current_global_index());
    } else {
      shuffle_queue_ref.current = [];
      shuffle_context_ref.current = "";
    }
  }, [get_current_global_index, reset_shuffle_queue]);

  const apply_mode = useCallback((mode: string) => {
    use_music_player.getState().set_viz_mode(mode);
  }, []);

  const set_viz_value = useCallback((key: VizNumberKey, value: number) => {
    use_music_player.getState().set_viz_value(key, value);
  }, []);

  const toggle_fullscreen = useCallback(() => {
    const album = album_ref.current;
    if (!album) {
      return;
    }
    if (is_mobile_device()) {
      set_fullscreen((current) => !current);
      return;
    }
    if (!document.fullscreenElement) {
      const request = album.requestFullscreen?.();
      if (request && typeof request.then === "function") {
        request.then(() => set_fullscreen(true)).catch(() => {});
      }
      return;
    }
    void document.exitFullscreen();
  }, []);

  const toggle_sidebar = useCallback(() => {
    set_sidebar_open((current) => !current);
  }, []);

  const handle_search = useCallback(
    (value: string) => {
      const query = value.trim().toLowerCase();
      query_ref.current = query;
      void load_list(1, query, use_music_player.getState().category, true);
    },
    [load_list],
  );

  const clear_search = useCallback(() => {
    if (search_ref.current) {
      search_ref.current.value = "";
    }
    query_ref.current = "";
    void load_list(1, "", use_music_player.getState().category, true);
  }, [load_list]);

  const select_category = useCallback(
    (value: string) => {
      const next = value || "All";
      set_categories_collapsed(true);
      void load_list(1, query_ref.current, next, false);
    },
    [load_list],
  );

  const go_prev_page = useCallback(() => {
    const state = use_music_player.getState();
    if (state.page <= 1) {
      return;
    }
    void load_list(state.page - 1, query_ref.current, state.category, true);
  }, [load_list]);

  const go_next_page = useCallback(() => {
    const state = use_music_player.getState();
    if (state.page >= state.total_pages) {
      return;
    }
    void load_list(state.page + 1, query_ref.current, state.category, true);
  }, [load_list]);

  const toggle_list = useCallback(() => {
    set_list_hidden((current) => !current);
  }, []);

  useEffect(() => {
    if (booted_ref.current) {
      return;
    }
    booted_ref.current = true;
    document.documentElement.setAttribute("data-theme", "dark");
    use_music_player.getState().load_duration_cache();
    use_music_player.getState().restore_preferences();

    const params = new URLSearchParams(window.location.search);
    const parsed_page = Number.parseInt(params.get("page") ?? "", 10);
    const initial_page = Number.isNaN(parsed_page) || parsed_page < 1 ? 1 : parsed_page;
    const raw_search = (params.get("search") ?? "").trim();
    const initial_search = raw_search.toLowerCase();
    if (search_ref.current) {
      search_ref.current.value = raw_search;
    }
    query_ref.current = initial_search;
    void load_categories();
    void (async () => {
      const result = await load_list(initial_page, initial_search, "All", false);
      if (!result) {
        return;
      }
      const track = use_music_player.getState().restore_track(result.tracks);
      if (!track) {
        return;
      }
      const index = result.tracks.findIndex((item) => item.id === track.id);
      play_track(track, Math.max(0, index), false);
    })();
  }, [load_categories, load_list, play_track]);

  useEffect(() => {
    const update = () => set_is_mobile(window.innerWidth <= 768);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    window.addEventListener("resize", resize_canvas);
    return () => window.removeEventListener("resize", resize_canvas);
  }, [resize_canvas]);

  useEffect(() => {
    const handle_click = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (
        sidebar_open &&
        sidebar_ref.current &&
        sidebar_toggle_ref.current &&
        !sidebar_ref.current.contains(target) &&
        !sidebar_toggle_ref.current.contains(target)
      ) {
        set_sidebar_open(false);
      }
      if (desktop_media_open && desktop_media_ref.current && !desktop_media_ref.current.contains(target)) {
        set_desktop_media_open(false);
      }
      if (social_open && social_ref.current && !social_ref.current.contains(target)) {
        set_social_open(false);
      }
    };
    document.addEventListener("click", handle_click);
    return () => document.removeEventListener("click", handle_click);
  }, [sidebar_open, desktop_media_open, social_open]);

  useEffect(() => {
    if (!lyrics_open) {
      return;
    }
    const handle_key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        set_lyrics_open(false);
      }
    };
    document.addEventListener("keydown", handle_key);
    return () => document.removeEventListener("keydown", handle_key);
  }, [lyrics_open]);

  useEffect(() => {
    document.body.classList.toggle("lyrics-modal-open", lyrics_open);
    return () => document.body.classList.remove("lyrics-modal-open");
  }, [lyrics_open]);

  useEffect(() => {
    document.body.classList.toggle("music-mobile-fullscreen", fullscreen && is_mobile);
    return () => document.body.classList.remove("music-mobile-fullscreen");
  }, [fullscreen, is_mobile]);

  useEffect(() => {
    const handle_change = () => {
      if (window.innerWidth > 768) {
        set_fullscreen(Boolean(document.fullscreenElement));
      }
    };
    document.addEventListener("fullscreenchange", handle_change);
    return () => document.removeEventListener("fullscreenchange", handle_change);
  }, []);

  useEffect(() => {
    const handle_popstate = () => {
      set_fullscreen(false);
    };
    window.addEventListener("popstate", handle_popstate);
    return () => window.removeEventListener("popstate", handle_popstate);
  }, []);

  useEffect(() => {
    const audio = audio_ref.current;
    if (audio) {
      audio.volume = volume / 100;
    }
  }, [volume]);

  useEffect(() => {
    const analyser = analyser_ref.current;
    if (analyser) {
      analyser.smoothingTimeConstant = viz.smooth / 100;
    }
    if (bass_filter_ref.current) {
      bass_filter_ref.current.gain.value = viz.bass;
    }
    if (treble_filter_ref.current) {
      treble_filter_ref.current.gain.value = viz.treble;
    }
  }, [viz.bass, viz.smooth, viz.treble]);

  useEffect(() => {
    if (!viz.off) {
      if (is_playing) {
        start_visualizer();
      }
      return;
    }
    stop_visualizer();
    const canvas = canvas_ref.current;
    const context = canvas_ctx_ref.current;
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [is_playing, start_visualizer, stop_visualizer, viz.off]);

  useEffect(() => {
    if (!song) {
      return;
    }
    const element = item_refs.current.get(song.id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [song, tracks]);

  useEffect(() => {
    if (!lyrics_open) {
      return;
    }
    const element = active_lyric_ref.current;
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [active_lyric, lyrics_open]);

  useEffect(() => {
    const missing = tracks.filter(
      (track) =>
        track.url &&
        !track.duration &&
        !use_music_player.getState().durations[duration_key(track)] &&
        !pending_durations_ref.current.has(duration_key(track)),
    );
    if (!missing.length) {
      return;
    }
    let cancelled = false;
    for (const track of missing) {
      pending_durations_ref.current.add(duration_key(track));
    }
    void (async () => {
      for (const track of missing) {
        const seconds = await load_audio_duration(track.url);
        pending_durations_ref.current.delete(duration_key(track));
        if (cancelled || seconds <= 0) {
          continue;
        }
        use_music_player.getState().set_duration(duration_key(track), seconds);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tracks]);

  return (
    <>
      <nav className="navbar">
        <div
          ref={sidebar_toggle_ref}
          className={`navbar-toggle nav-toggle${sidebar_open ? " active" : ""}`}
          id="navbarToggle"
          role="button"
          tabIndex={0}
          onClick={toggle_sidebar}
        >
          <ion-icon
            name={sidebar_open ? "close-outline" : "menu-outline"}
            className="navbar-toggle-icon"
          />
        </div>
        <div
          ref={sidebar_ref}
          className={`sidebar${sidebar_open ? " active" : ""}`}
          id="sidebar"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              set_sidebar_open(false);
            }
          }}
        >
          <ul id="mobileNavList">
            <li>
              <a href="/portfolio">
                <ion-icon name="person-outline" />
                Portfolio
              </a>
            </li>
            <li className={`mobile-media-dropdown active${mobile_media_open ? " is-open" : ""}`}>
              <button
                type="button"
                className="mobile-media-toggle"
                tabIndex={0}
                onClick={() => set_mobile_media_open((current) => !current)}
              >
                <ion-icon name="folder-outline" />
                Media
                <ion-icon className="mobile-media-chevron" name="chevron-down-outline" />
              </button>
              <ul className="mobile-media-submenu">
                <li>
                  <a href="/gallery">
                    <ion-icon name="images-outline" />
                    Gallery
                  </a>
                </li>
                <li>
                  <a href="/vlog">
                    <ion-icon name="videocam-outline" />
                    Vlog
                  </a>
                </li>
                <li className="active">
                  <a href="/music">
                    <ion-icon name="musical-notes-outline" />
                    Music
                  </a>
                </li>
              </ul>
            </li>
            <li>
              <a href="/concern">
                <ion-icon name="chatbubbles-outline" />
                Concern
              </a>
            </li>
          </ul>
          <a className="sidebar-booknow-btn" href="/build">
            Build Now
          </a>
        </div>
        <ul id="navbarMenu">
          <li>
            <a href="/portfolio">
              <ion-icon name="person-outline" />
              Portfolio
            </a>
          </li>
          <li ref={desktop_media_ref} className={`media-dropdown active${desktop_media_open ? " is-open" : ""}`}>
            <button
              type="button"
              className="media-dropdown-trigger"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                set_desktop_media_open((current) => !current);
              }}
            >
              <ion-icon name="folder-outline" />
              Media
              <ion-icon name="chevron-down-outline" />
            </button>
            <div className="media-megamenu">
              <a href="/gallery" className="media-megamenu__item">
                <ion-icon name="images-outline" />
                <span>Gallery</span>
              </a>
              <a href="/vlog" className="media-megamenu__item">
                <ion-icon name="videocam-outline" />
                <span>Vlog</span>
              </a>
              <a href="/music" className="media-megamenu__item active">
                <ion-icon name="musical-notes-outline" />
                <span>Music</span>
              </a>
            </div>
          </li>
          <li>
            <a href="/concern">
              <ion-icon name="chatbubbles-outline" />
              Concern
            </a>
          </li>
          <li>
            <a href="/donation">
              <ion-icon name="heart-outline" />
              Donation
            </a>
          </li>
        </ul>
        <div className="navbarMenu2">
          <a className="booknow-btn" href="/build">
            Build Now
          </a>
          <div ref={social_ref} className={`social-dropdown${social_open ? " active" : ""}`}>
            <button
              type="button"
              className="social-dropdown-btn"
              onClick={() => set_social_open((current) => !current)}
            >
              <ion-icon name="share-social-outline" />
              <span>Socials</span>
              <ion-icon name="chevron-down-outline" className="dropdown-arrow" />
            </button>
            <ul className="social-icon">
              {SOCIALS.map(([icon, label, href]) => (
                <li key={label} className="social-icon__item">
                  <a className="social-icon__link" href={href} target="_blank" rel="noreferrer">
                    <ion-icon name={icon} />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="searchbar-container">
            <ion-icon name="search-outline" className="search-icon" />
            <input
              ref={search_ref}
              type="text"
              id="navbarSearch"
              placeholder="Search music, artist, or album..."
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handle_search(event.currentTarget.value);
                }
              }}
              onBlur={(event) => {
                if (event.target.value.trim().toLowerCase() !== query_ref.current) {
                  handle_search(event.target.value);
                }
              }}
            />
            <span
              className="clear-icon"
              role="button"
              tabIndex={0}
              onClick={clear_search}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  clear_search();
                }
              }}
            >
              <ion-icon name="close-outline" />
            </span>
          </div>
        </div>
      </nav>

      <main id="musicMain" className={list_hidden ? "music-list-hidden" : undefined}>
        <button
          className="music-list-tab"
          id="musicListTab"
          type="button"
          title={list_hidden ? "Maximize sidebar" : "Minimize sidebar"}
          aria-expanded={!list_hidden}
          onClick={toggle_list}
        >
          <ion-icon name="chevron-back-outline" />
        </button>
        <div className="music-list">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h1 id="music-header">
              {total === null ? "My Tracks" : `My Tracks (${total} ${total === 1 ? "song" : "songs"})`}
            </h1>
            <button
              id="categoryToggle"
              type="button"
              className="category-toggle-btn"
              aria-expanded={!categories_collapsed}
              title="Toggle categories"
              onClick={() => set_categories_collapsed((current) => !current)}
            >
              <span className="category-toggle__label">Categories</span>
              <ion-icon
                name={categories_collapsed ? "chevron-up-outline" : "chevron-down-outline"}
                className="category-toggle__icon"
              />
            </button>
          </div>
          <div
            className={`category-tabs${categories_collapsed ? " category-tabs--collapsed" : ""}`}
            id="categoryTabs"
          >
            {categories.length ? (
              <div className="category-tag-row">
                {categories.map((name) => {
                  const is_active = name === category;
                  const count = category_counts[name] ?? 0;
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`category-tag${is_active ? " active" : ""}`}
                      data-category={name}
                      aria-pressed={is_active}
                      onClick={() => select_category(name)}
                    >
                      {CATEGORY_ICONS[name] ?? "🎵"} {name}{" "}
                      <span className="category-tag__count">{count}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <div className="dots-loader">
            <div className="dot" />
            <div className="dot" />
            <div className="dot" />
          </div>
          <div className="music-list-items" id="musicList">
            {loading && !tracks.length ? (
              <div className="music-skeleton">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div className="music-skeleton-item" key={index}>
                    <div className="music-skeleton-img" />
                    <div className="music-skeleton-body">
                      <div className="music-skeleton-line music-skeleton-line--title" />
                      <div className="music-skeleton-line music-skeleton-line--artist" />
                    </div>
                    <div className="music-skeleton-actions">
                      <div className="music-skeleton-btn" />
                      <div className="music-skeleton-btn" />
                      <div className="music-skeleton-duration" />
                    </div>
                  </div>
                ))}
              </div>
            ) : tracks.length ? (
              tracks.map((track, index) => {
                const vote = votes[track.id];
                const is_active = song?.id === track.id;
                const duration_value = track.duration || durations[duration_key(track)] || 0;
                const is_voting = voting_id === track.id;
                return (
                  <div
                    key={track.id}
                    className={`music-item${is_active ? " active" : ""}`}
                    ref={(element) => {
                      if (element) {
                        item_refs.current.set(track.id, element);
                      } else {
                        item_refs.current.delete(track.id);
                      }
                    }}
                    onClick={() => play_track(track, index, true)}
                  >
                    <div className="left-content">
                      <div className={`image-wrapper${is_active ? " active" : ""}`}>
                        <img
                          src={track.image}
                          alt={track.title}
                          loading="lazy"
                          decoding="async"
                        />
                        <ion-icon name="play-circle-outline" className="hover-play-icon" />
                      </div>
                      <div className="title-artist">
                        <span className="title">{track.title}</span>
                        <span className="artist">{track.artist}</span>
                      </div>
                    </div>
                    <div className="music-item-actions">
                      <div className="vote-group">
                        <button
                          className={`vote-btn like-btn${vote?.user_vote === true ? " voted" : ""}`}
                          data-music-id={track.id}
                          data-vote="1"
                          type="button"
                          aria-label="Like"
                          disabled={is_voting}
                          onClick={(event) => {
                            event.stopPropagation();
                            void cast_vote(track, true);
                          }}
                        >
                          <ion-icon
                            name={is_voting ? "reload-outline" : "thumbs-up-outline"}
                            className={is_voting ? "vote-btn-spin" : undefined}
                          />
                          <span className="vote-count">{vote?.like_counts ?? 0}</span>
                        </button>
                        <button
                          className={`vote-btn dislike-btn${vote?.user_vote === false ? " voted" : ""}`}
                          data-music-id={track.id}
                          data-vote="0"
                          type="button"
                          aria-label="Dislike"
                          disabled={is_voting}
                          onClick={(event) => {
                            event.stopPropagation();
                            void cast_vote(track, false);
                          }}
                        >
                          <ion-icon
                            name={is_voting ? "reload-outline" : "thumbs-down-outline"}
                            className={is_voting ? "vote-btn-spin" : undefined}
                          />
                          <span className="vote-count">{vote?.dislike_counts ?? 0}</span>
                        </button>
                      </div>
                      <div className="duration-row">
                        <span className="duration">
                          {duration_value ? format_time(duration_value) : "--:--"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : category !== "All" ? (
              <div className="empty-category-state">
                <span className="empty-category-state__icon">{CATEGORY_ICONS[category] ?? "🎵"}</span>
                <p className="empty-category-state__text">
                  There is no music in <strong>{category}</strong>
                </p>
              </div>
            ) : (
              <p className="no-results">No songs found.</p>
            )}
          </div>
          <div className="pagination-controls">
            <button className="page-btn" type="button" disabled={page <= 1} onClick={go_prev_page}>
              ← Prev
            </button>
            <span className="page-info" id="pageInfo">
              Page {page} of {total_pages}
            </span>
            <button
              className="page-btn"
              type="button"
              disabled={page >= total_pages}
              onClick={go_next_page}
            >
              Next →
            </button>
          </div>
        </div>

        <div
          ref={album_ref}
          className={`album-section${fullscreen ? (is_mobile ? " fullscreen-mobile" : " fullscreen") : ""}`}
          id="albumSection"
          style={{ backgroundImage: `url('${song?.image || COVER_ART}')` }}
        >
          <canvas id="beatVisualizer" ref={canvas_ref} />
          <div className="desk-player">
            <div className={`tonearm${is_playing ? " playing" : ""}`} id="tonearm">
              <span className="tonearm-pivot" />
            </div>
            <div className={`vinyl-disc${is_playing ? " spinning" : ""}`} id="vinylDisc">
              <img
                id="coverImg"
                className="cover-img"
                src={song?.image || COVER_ART}
                alt="Cover Art"
              />
            </div>
          </div>
          <div className="now-playing" id="nowPlaying">
            <ion-icon name="musical-notes-outline" /> {song ? song.title : "Select a song"}
          </div>
          <div
            id="visualizerSettingsPanel"
            className={`visualizer-settings${viz_open ? " open" : ""}`}
            aria-hidden={viz_open ? "false" : "true"}
          >
            <div className="visualizer-settings__header">
              <h3>Visualizer Settings</h3>
              <button
                id="visualizerCloseBtn"
                type="button"
                aria-label="Close settings"
                onClick={() => set_viz_open(false)}
              >
                ✕
              </button>
            </div>
            <div className="visualizer-off-toggle">
              <label htmlFor="vizOffToggle">Visualizer On</label>
              <label className="switch">
                <input
                  type="checkbox"
                  id="vizOffToggle"
                  checked={!viz.off}
                  onChange={(event) =>
                    use_music_player.getState().set_viz_off(!event.target.checked)
                  }
                />
                <span className="slider" />
              </label>
            </div>
            <div className="visualizer-modes" id="visualizerModes">
              {["Disco", "Jazz", "Neon Wave", "Cyberpunk", "Lo-fi", "EDM", "Chill", "Custom"].map(
                (mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-mode={mode}
                    className={viz.mode === mode ? "active" : undefined}
                    onClick={() => apply_mode(mode)}
                  >
                    {mode === "Custom" ? "Custom Mode" : mode}
                  </button>
                ),
              )}
            </div>
            <div className="visualizer-settings__grid" id="visualizerCustomControls">
              <label>
                Hertz Range{" "}
                <input
                  id="vizFreq"
                  type="range"
                  min="32"
                  max="512"
                  value={viz.freq}
                  onChange={(event) => set_viz_value("freq", Number(event.target.value))}
                />
              </label>
              <label>
                Bass{" "}
                <input
                  id="vizBass"
                  type="range"
                  min="0"
                  max="30"
                  value={viz.bass}
                  onChange={(event) => set_viz_value("bass", Number(event.target.value))}
                />
              </label>
              <label>
                Treble{" "}
                <input
                  id="vizTreble"
                  type="range"
                  min="0"
                  max="30"
                  value={viz.treble}
                  onChange={(event) => set_viz_value("treble", Number(event.target.value))}
                />
              </label>
              <label>
                Sensitivity{" "}
                <input
                  id="vizSensitivity"
                  type="range"
                  min="20"
                  max="240"
                  value={viz.sensitivity}
                  onChange={(event) => set_viz_value("sensitivity", Number(event.target.value))}
                />
              </label>
              <label>
                Bar Count{" "}
                <input
                  id="vizBars"
                  type="range"
                  min="16"
                  max="180"
                  value={viz.bars}
                  onChange={(event) => set_viz_value("bars", Number(event.target.value))}
                />
              </label>
              <label>
                Speed{" "}
                <input
                  id="vizSpeed"
                  type="range"
                  min="1"
                  max="30"
                  value={viz.speed}
                  onChange={(event) => set_viz_value("speed", Number(event.target.value))}
                />
              </label>
              <label>
                Glow{" "}
                <input
                  id="vizGlow"
                  type="range"
                  min="0"
                  max="35"
                  value={viz.glow}
                  onChange={(event) => set_viz_value("glow", Number(event.target.value))}
                />
              </label>
              <label>
                Smoothness{" "}
                <input
                  id="vizSmooth"
                  type="range"
                  min="0"
                  max="95"
                  value={viz.smooth}
                  onChange={(event) => set_viz_value("smooth", Number(event.target.value))}
                />
              </label>
            </div>
          </div>
          <div
            id="visualizerSettingsBackdrop"
            className={`visualizer-settings-backdrop${viz_open ? " open" : ""}`}
            aria-hidden={viz_open ? "false" : "true"}
            onClick={() => set_viz_open(false)}
          />
        </div>
      </main>

      <footer className="player" id="player">
        <div className="left">
          <div className="cover-section">
            <img
              id="playerCoverImg"
              className="cover-img"
              src={song?.image || COVER_ART}
              alt="Cover Art"
            />
            <div className="now-playing" id="playerNowPlaying">
              {song ? (
                <div className="title-artist">
                  <span className="title">{song.title}</span>
                  <span className="artist">{song.artist}</span>
                </div>
              ) : (
                "Select a song"
              )}
            </div>
          </div>
          <div className="share-section">
            <button
              id="lyricsBtn"
              type="button"
              title={lyrics_song ? "Lyrics" : "Lyrics unavailable"}
              aria-label="Open lyrics"
              aria-disabled={!lyrics_song}
              className={lyrics_song ? undefined : "is-disabled"}
              disabled={!lyrics_song}
              onClick={() => set_lyrics_open(true)}
            >
              <ion-icon name="document-text-outline" />
            </button>
            <button id="downloadBtn" type="button" title="Download Song" onClick={download_song}>
              <ion-icon name="download-outline" />
            </button>
            <button id="copyLinkBtn" type="button" title="Copy Link" onClick={copy_link}>
              <ion-icon name="copy-outline" />
            </button>
          </div>
        </div>
        <div className="center">
          <div className="progress-container">
            <span className="time" id="currentTime">
              {format_time(current_time)}
            </span>
            <div
              className="progress-bar"
              id="progressBar"
              ref={progress_ref}
              onClick={(event) => seek_at_client_x(event.clientX)}
              onMouseDown={(event) => {
                set_dragging(true);
                seek_at_client_x(event.clientX);
              }}
              onTouchStart={(event) => {
                set_dragging(true);
                if (event.touches[0]) {
                  seek_at_client_x(event.touches[0].clientX);
                }
              }}
            >
              <div
                className="progress"
                id="progress"
                style={{ width: `${progress_percent}%` }}
              />
              <span
                className="progress-handle"
                id="progressHandle"
                style={{ left: `${progress_percent}%` }}
              />
            </div>
            <span className="time" id="totalDuration">
              {format_time(duration)}
            </span>
          </div>
        </div>
        <div className="right">
          <div className="controls">
            <button
              type="button"
              className="icon-btn"
              title="Previous"
              aria-label="Previous track"
              onClick={() => void prev_song()}
            >
              <ion-icon name="play-skip-back-outline" />
            </button>
            <button
              type="button"
              id="playPauseBtn"
              className="icon-btn play-btn"
              title={is_playing ? "Pause" : "Play"}
              aria-label={is_playing ? "Pause" : "Play"}
              onClick={toggle_play}
            >
              <ion-icon name={is_playing ? "pause-outline" : "play-outline"} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="Next"
              aria-label="Next track"
              onClick={() => void next_song()}
            >
              <ion-icon name="play-skip-forward-outline" />
            </button>
            <button
              type="button"
              id="shuffleBtn"
              className={`icon-btn${shuffle ? " is-on" : " is-off"}`}
              title={`Shuffle: ${shuffle ? "On" : "Off"}`}
              aria-label="Toggle shuffle"
              aria-pressed={shuffle}
              onClick={toggle_shuffle}
            >
              <ion-icon name={shuffle ? "shuffle" : "shuffle-outline"} />
            </button>
            <div className="volume-container">
              <input
                type="range"
                className="volume-slider"
                min="0"
                max="100"
                id="volumeSlider"
                value={volume}
                onChange={(event) =>
                  use_music_player.getState().set_volume(Number(event.target.value))
                }
              />
              <span className="volume-percentage" id="volumePercentage">
                {volume}%
              </span>
            </div>
            <button
              type="button"
              id="autoplayBtn"
              className={`icon-btn${autoplay ? "" : " is-off"}`}
              title={`Autoplay: ${autoplay ? "On" : "Off"}`}
              aria-label="Toggle autoplay"
              aria-pressed={autoplay}
              onClick={toggle_autoplay}
            >
              <ion-icon name={autoplay ? "repeat" : "repeat-outline"} />
            </button>
            <button
              type="button"
              id="fullscreenBtn"
              className="icon-btn"
              title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              aria-pressed={fullscreen}
              onClick={toggle_fullscreen}
            >
              {fullscreen ? "⮌" : "⛶"}
            </button>
            <button
              id="visualizerSettingsBtn"
              className="icon-btn"
              type="button"
              title="Visualizer Settings"
              aria-label="Visualizer settings"
              onClick={() => set_viz_open(true)}
            >
              <ion-icon name="options-outline" />
            </button>
          </div>
        </div>
        <audio
          id="audioPlayer"
          ref={audio_ref}
          onTimeUpdate={(event) =>
            use_music_player.getState().set_current_time(event.currentTarget.currentTime || 0)
          }
          onLoadedMetadata={(event) => {
            const value = event.currentTarget.duration;
            if (Number.isFinite(value)) {
              use_music_player.getState().set_media_duration(value);
            }
          }}
          onPlay={() => use_music_player.getState().set_is_playing(true)}
          onPause={() => use_music_player.getState().set_is_playing(false)}
          onEnded={handle_ended}
        />
      </footer>

      <div id="copyPopup" style={{ display: copy_visible ? "block" : "none" }}>
        Copied to clipboard!
      </div>
      <div
        id="lyricsModal"
        className={`lyrics-modal${lyrics_open ? " is-open" : ""}`}
        aria-hidden={lyrics_open ? "false" : "true"}
      >
        <div className="lyrics-modal__backdrop" data-lyrics-close onClick={() => set_lyrics_open(false)} />
        <aside
          className="lyrics-modal__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lyricsModalTitle"
          aria-describedby="lyricsModalContent"
        >
          <div className="lyrics-modal__header">
            <div className="lyrics-modal__heading">
              <span className="lyrics-modal__eyebrow">Lyrics</span>
              <h3 id="lyricsModalTitle">
                {lyrics_song ? lyrics_song.title || "Lyrics" : "Select a song"}
              </h3>
              <p id="lyricsModalArtist">{lyrics_song?.artist ?? ""}</p>
            </div>
            <button
              id="lyricsCloseBtn"
              className="lyrics-modal__close"
              type="button"
              aria-label="Close lyrics panel"
              onClick={() => set_lyrics_open(false)}
            >
              <ion-icon name="close-outline" />
            </button>
          </div>
          <div className="lyrics-modal__body">
            <div
              id="lyricsModalContent"
              className={`lyrics-modal__content${lyrics_empty_text ? " is-empty" : ""}`}
            >
              {lyrics_empty_text ? (
                <div className="lyrics-modal__line lyrics-modal__line--empty-state">
                  {lyrics_empty_text}
                </div>
              ) : (
                lyric_lines.map((line, index) => {
                  const is_lrc = lyrics_data.is_lrc;
                  const is_active = is_lrc && index === active_lyric;
                  const line_class = `lyrics-modal__line${line.text.trim() ? "" : " lyrics-modal__line--blank"}${is_active ? " is-active" : ""}`;
                  const seek = () => {
                    const audio = audio_ref.current;
                    if (!audio || !Number.isFinite(line.time)) {
                      return;
                    }
                    audio.currentTime = line.time;
                  };
                  return (
                    <div
                      key={`${index}-${line.time}`}
                      className={line_class}
                      ref={is_active ? active_lyric_ref : undefined}
                      data-index={is_lrc ? String(index) : undefined}
                      data-time={is_lrc ? String(line.time) : undefined}
                      role={is_lrc ? "button" : undefined}
                      tabIndex={is_lrc ? 0 : undefined}
                      onClick={is_lrc ? seek : undefined}
                      onKeyDown={
                        is_lrc
                          ? (event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                seek();
                              }
                            }
                          : undefined
                      }
                    >
                      {line.text.trim() ? line.text : "\u00a0"}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      <ConfirmModal />
      <ToastHost />
    </>
  );
}

"use client";

import { create } from "zustand";

export type ContentKind = "gallery" | "vlog";

export type ContentCounts = {
  like_counts: number;
  comment_counts: number;
  is_liked: boolean;
};

export const EMPTY_CONTENT_COUNTS: ContentCounts = {
  like_counts: 0,
  comment_counts: 0,
  is_liked: false,
};

export function content_key(kind: ContentKind, id: string): string {
  return `${kind}:${id}`;
}

interface ContentCountsState {
  counts: Record<string, ContentCounts>;
  load: (kind: ContentKind, ids: string[]) => Promise<void>;
  set_counts: (kind: ContentKind, entries: Record<string, ContentCounts>) => void;
  set_count: (kind: ContentKind, id: string, counts: ContentCounts) => void;
  patch_count: (kind: ContentKind, id: string, patch: Partial<ContentCounts>) => void;
  remove_count: (kind: ContentKind, id: string) => void;
  adjust_comments: (kind: ContentKind, id: string, delta: number) => void;
}

function read_json_payload(payload: unknown): Record<string, unknown> {
  if (payload && typeof payload === "object") {
    return payload as Record<string, unknown>;
  }
  return {};
}

function to_counts(payload: unknown): ContentCounts {
  const entry = read_json_payload(payload);
  return {
    like_counts: Number(entry.like_counts ?? 0),
    comment_counts: Number(entry.comment_counts ?? 0),
    is_liked: entry.is_liked === true,
  };
}

function endpoints(kind: ContentKind): {
  base: string;
  batch_param: string;
  single_param: string;
} {
  if (kind === "vlog") {
    return {
      base: "/api/vlog-like",
      batch_param: "vlog_ids",
      single_param: "vlog_id",
    };
  }
  return {
    base: "/api/gallery-like",
    batch_param: "gallery_ids",
    single_param: "gallery_id",
  };
}

export const use_content_counts = create<ContentCountsState>((set, get) => {
  const requests: Record<ContentKind, number> = { gallery: 0, vlog: 0 };

  return {
    counts: {},
    load: async (kind, ids) => {
      const unique = Array.from(new Set(ids.filter(Boolean)));
      if (!unique.length) {
        return;
      }
      const { base, batch_param, single_param } = endpoints(kind);
      const id = ++requests[kind];

      const merge = (entries: Record<string, ContentCounts>): void => {
        if (id !== requests[kind]) {
          return;
        }
        set((state) => {
          const next = { ...state.counts };
          for (const [content_id, counts] of Object.entries(entries)) {
            next[content_key(kind, content_id)] = counts;
          }
          return { counts: next };
        });
      };

      try {
        const params = new URLSearchParams({ [batch_param]: unique.join(",") });
        const response = await fetch(`${base}/counts/batch?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch ${kind} counts`);
        }
        const payload = read_json_payload(await response.json());
        const items = read_json_payload(payload.items);
        const entries: Record<string, ContentCounts> = {};
        for (const [content_id, value] of Object.entries(items)) {
          entries[content_id] = to_counts(value);
        }
        merge(entries);
        return;
      } catch {
        for (const content_id of unique) {
          try {
            const params = new URLSearchParams({ [single_param]: content_id });
            const response = await fetch(`${base}/counts?${params.toString()}`);
            if (!response.ok) {
              continue;
            }
            merge({ [content_id]: to_counts(await response.json()) });
          } catch {
            continue;
          }
        }
      }
    },
    set_counts: (kind, entries) =>
      set((state) => {
        const next = { ...state.counts };
        for (const [id, counts] of Object.entries(entries)) {
          next[content_key(kind, id)] = counts;
        }
        return { counts: next };
      }),
    set_count: (kind, id, counts) =>
      set((state) => ({ counts: { ...state.counts, [content_key(kind, id)]: counts } })),
    patch_count: (kind, id, patch) => {
      const key = content_key(kind, id);
      const current = get().counts[key] ?? EMPTY_CONTENT_COUNTS;
      set((state) => ({ counts: { ...state.counts, [key]: { ...current, ...patch } } }));
    },
    remove_count: (kind, id) => {
      const key = content_key(kind, id);
      if (!(key in get().counts)) {
        return;
      }
      set((state) => {
        const next = { ...state.counts };
        delete next[key];
        return { counts: next };
      });
    },
    adjust_comments: (kind, id, delta) => {
      const key = content_key(kind, id);
      const current = get().counts[key] ?? EMPTY_CONTENT_COUNTS;
      set((state) => ({
        counts: {
          ...state.counts,
          [key]: {
            ...current,
            comment_counts: Math.max(0, current.comment_counts + delta),
          },
        },
      }));
    },
  };
});

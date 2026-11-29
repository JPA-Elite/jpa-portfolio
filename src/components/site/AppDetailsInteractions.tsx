"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { Clickable } from "@/components/site/Clickable";

export type AppSnapshot = { image_url?: string; title?: string };

export type AppDetailsLabels = {
  like: string;
  dislike: string;
  share: string;
  shareDefaultTitle: string;
  shareDefaultText: string;
  shareStateShared: string;
  shareStateCopied: string;
  shareStateError: string;
  sharePromptCopyLink: string;
  snapshots: string;
  snapshotLabel: string;
  previous: string;
  next: string;
};

type VoteCounts = {
  like_counts: number;
  dislike_counts: number;
  user_vote: boolean | null;
};

const EMPTY_VOTES: VoteCounts = { like_counts: 0, dislike_counts: 0, user_vote: null };

function prefers_reduced_motion(): boolean {
  return Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
}

function normalize_share_url(raw_url: string | null): string {
  if (!raw_url) {
    return window.location.href;
  }
  try {
    return new URL(raw_url, window.location.origin).href;
  } catch {
    return window.location.href;
  }
}

function copy_text_fallback(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

export function AppReactions({
  app_id,
  app_name,
  share_url,
  labels,
}: {
  app_id: string;
  app_name: string;
  share_url: string;
  labels: AppDetailsLabels;
}) {
  const [votes, set_votes] = useState<VoteCounts>(EMPTY_VOTES);
  const [busy, set_busy] = useState(false);
  const [share_state, set_share_state] = useState<string | null>(null);

  const total = votes.like_counts + votes.dislike_counts;
  const ratio = total < 1 ? 0 : Math.round((votes.like_counts / total) * 100);

  useEffect(() => {
    if (!app_id) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const params = new URLSearchParams({ app_id });
        const response = await fetch(`/api/built-app-like/counts?${params.toString()}`);
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as Partial<VoteCounts>;
        if (cancelled) {
          return;
        }
        set_votes({
          like_counts: Number(payload.like_counts ?? 0),
          dislike_counts: Number(payload.dislike_counts ?? 0),
          user_vote:
            payload.user_vote === true ? true : payload.user_vote === false ? false : null,
        });
      } catch {
        return;
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [app_id]);

  useEffect(() => {
    if (share_state === null) {
      return;
    }
    const timer = setTimeout(() => set_share_state(null), 1200);
    return () => clearTimeout(timer);
  }, [share_state]);

  const vote = useCallback(
    async (is_like: boolean) => {
      if (busy || !app_id) {
        return;
      }
      set_busy(true);
      try {
        const response = await fetch("/api/built-app-like/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ app_id, is_like }),
        });
        if (!response.ok) {
          return;
        }
        const params = new URLSearchParams({ app_id });
        const counts_response = await fetch(`/api/built-app-like/counts?${params.toString()}`);
        if (!counts_response.ok) {
          return;
        }
        const payload = (await counts_response.json()) as Partial<VoteCounts>;
        set_votes({
          like_counts: Number(payload.like_counts ?? 0),
          dislike_counts: Number(payload.dislike_counts ?? 0),
          user_vote:
            payload.user_vote === true ? true : payload.user_vote === false ? false : null,
        });
      } catch {
        return;
      } finally {
        set_busy(false);
      }
    },
    [app_id, busy],
  );

  const share = useCallback(async () => {
    const title = app_name || labels.shareDefaultTitle;
    const text = labels.shareDefaultText;
    const url = normalize_share_url(share_url);
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        set_share_state(labels.shareStateShared);
        return;
      }
      let copied = false;
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          copied = true;
        } catch {
          copied = copy_text_fallback(url);
        }
      } else {
        copied = copy_text_fallback(url);
      }
      if (copied) {
        set_share_state(labels.shareStateCopied);
        return;
      }
      window.prompt(labels.sharePromptCopyLink, url);
    } catch (error) {
      if ((error as Error | null)?.name === "AbortError") {
        return;
      }
      set_share_state(labels.shareStateError);
    }
  }, [app_name, labels, share_url]);

  return (
    <aside className="app-details__reactions" aria-label={app_name}>
      <div className="app-details__split-card">
        <span
          className="app-details__ratio-fill"
          hidden={total < 1}
          style={{ height: total < 1 ? "0%" : `${ratio}%` }}
        />
        <button
          type="button"
          className={
            votes.user_vote === true
              ? "app-details__half app-details__half--like is-voted"
              : "app-details__half app-details__half--like"
          }
          aria-label={`${labels.like} ${app_name}`}
          disabled={busy}
          onClick={() => {
            void vote(true);
          }}
        >
          <ion-icon
            name={votes.user_vote === true ? "thumbs-up" : "thumbs-up-outline"}
            aria-hidden="true"
          />
          <span className="app-details__half-count">{votes.like_counts}</span>
          <span className="app-details__half-label">{labels.like}</span>
        </button>
        <span className="app-details__split-divider" aria-hidden="true" />
        <button
          type="button"
          className={
            votes.user_vote === false
              ? "app-details__half app-details__half--dislike is-voted"
              : "app-details__half app-details__half--dislike"
          }
          aria-label={`${labels.dislike} ${app_name}`}
          disabled={busy}
          onClick={() => {
            void vote(false);
          }}
        >
          <ion-icon
            name={votes.user_vote === false ? "thumbs-down" : "thumbs-down-outline"}
            aria-hidden="true"
          />
          <span className="app-details__half-count">{votes.dislike_counts}</span>
          <span className="app-details__half-label">{labels.dislike}</span>
        </button>
      </div>
      <button
        type="button"
        className={share_state ? "app-details__share-wide is-shared" : "app-details__share-wide"}
        aria-label={`${labels.share} ${app_name}`}
        onClick={() => {
          void share();
        }}
      >
        <ion-icon name="share-social-outline" aria-hidden="true" />
        <span className="action-state-label">{share_state ?? labels.share}</span>
      </button>
    </aside>
  );
}

function get_gap(track: HTMLElement): number {
  const styles = window.getComputedStyle(track);
  const gap = parseFloat(styles.columnGap || styles.gap || "16");
  return Number.isNaN(gap) ? 16 : gap;
}

export function AppSnapshots({
  app_name,
  snapshots,
  gallery,
  labels,
  empty_text,
}: {
  app_name: string;
  snapshots: AppSnapshot[];
  gallery: { image_url?: string; title?: string }[];
  labels: AppDetailsLabels;
  empty_text: string;
}) {
  const track_ref = useRef<HTMLDivElement>(null);
  const slide_refs = useRef<(HTMLElement | null)[]>([]);
  const [per_view, set_per_view] = useState(1);
  const [active_page, set_active_page] = useState(0);
  const ticking = useRef(false);

  const slide_count = snapshots.length;
  const page_count = Math.max(1, Math.ceil(slide_count / per_view));
  const single_page = page_count < 2;

  const measure = useCallback(() => {
    const track = track_ref.current;
    const first = slide_refs.current[0];
    if (!track || !first) {
      return 1;
    }
    const slide_width = first.getBoundingClientRect().width;
    if (!slide_width) {
      return 1;
    }
    const per = Math.round((track.clientWidth + get_gap(track)) / (slide_width + get_gap(track)));
    return Math.max(1, Math.min(slide_count, per));
  }, [slide_count]);

  const slide_left = useCallback((index: number) => {
    const track = track_ref.current;
    const slide = slide_refs.current[index];
    if (!track || !slide) {
      return 0;
    }
    return Math.max(0, slide.offsetLeft - track.offsetLeft);
  }, []);

  const sync_from_scroll = useCallback(() => {
    const track = track_ref.current;
    if (!track) {
      return;
    }
    let best = 0;
    let best_distance = Number.POSITIVE_INFINITY;
    slide_refs.current.forEach((slide, index) => {
      if (!slide) {
        return;
      }
      const distance = Math.abs(track.scrollLeft - (slide.offsetLeft - track.offsetLeft));
      if (distance < best_distance) {
        best_distance = distance;
        best = index;
      }
    });
    const view = measure();
    set_per_view(view);
    set_active_page(Math.max(0, Math.min(Math.max(1, Math.ceil(slide_count / view)) - 1, Math.floor(best / view))));
  }, [measure, slide_count]);

  const scroll_to_page = useCallback(
    (page: number, behavior?: ScrollBehavior) => {
      const track = track_ref.current;
      if (!track) {
        return;
      }
      const view = measure();
      const pages = Math.max(1, Math.ceil(slide_count / view));
      const target_page = Math.max(0, Math.min(pages - 1, page));
      const target_index = Math.max(0, Math.min(slide_count - 1, target_page * view));
      const mode = behavior ?? (prefers_reduced_motion() ? "auto" : "smooth");
      track.scrollTo({ left: slide_left(target_index), behavior: mode });
      set_per_view(view);
      set_active_page(target_page);
    },
    [measure, slide_count, slide_left],
  );

  useEffect(() => {
    if (!slide_count) {
      return;
    }
    const view = measure();
    set_per_view(view);
    const pages = Math.max(1, Math.ceil(slide_count / view));
    set_active_page((current) => Math.min(current, pages - 1));
  }, [measure, slide_count]);

  useEffect(() => {
    if (!slide_count) {
      return;
    }
    const on_resize = () => {
      const track = track_ref.current;
      if (!track) {
        return;
      }
      const view = measure();
      track.scrollTo({ left: slide_left(active_page * view), behavior: "auto" });
      set_per_view(view);
    };
    window.addEventListener("resize", on_resize, { passive: true });
    return () => window.removeEventListener("resize", on_resize);
  }, [active_page, measure, slide_count, slide_left]);

  const on_scroll = useCallback(() => {
    if (ticking.current) {
      return;
    }
    ticking.current = true;
    window.requestAnimationFrame(() => {
      sync_from_scroll();
      ticking.current = false;
    });
  }, [sync_from_scroll]);

  const on_key_down = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scroll_to_page(active_page - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        scroll_to_page(active_page + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        scroll_to_page(0);
      } else if (event.key === "End") {
        event.preventDefault();
        scroll_to_page(page_count - 1);
      }
    },
    [active_page, page_count, scroll_to_page],
  );

  const dots = useMemo(() => Array.from({ length: page_count }, (_, index) => index), [page_count]);

  return (
    <section className="app-details__section" aria-labelledby="appSnapshotsTitle">
      <div className="app-details__snap-head">
        <h2 id="appSnapshotsTitle">{labels.snapshots}</h2>
        {slide_count ? (
          <span className="app-details__snap-count">
            {active_page + 1} / {page_count}
          </span>
        ) : null}
      </div>
      {slide_count ? (
        <>
          <div className="app-details__slideshow">
            <button
              type="button"
              className="app-details__slide-btn app-details__slide-btn--prev"
              aria-label={labels.previous}
              hidden={single_page}
              disabled={active_page === 0}
              onClick={() => scroll_to_page(active_page - 1)}
            >
              <ion-icon name="chevron-back-outline" aria-hidden="true" />
            </button>
            <div
              ref={track_ref}
              className="app-details__slideshow-viewport"
              tabIndex={0}
              aria-label={labels.snapshots}
              onScroll={on_scroll}
              onKeyDown={on_key_down}
            >
              {snapshots.map((snapshot, index) => {
                const in_page = Math.floor(index / per_view) === active_page;
                return (
                  <figure
                    key={index}
                    ref={(node) => {
                      slide_refs.current[index] = node;
                    }}
                    className={in_page ? "app-details__slide is-active" : "app-details__slide"}
                  >
                    <div className="app-details__slide-media">
                      {snapshot.image_url ? (
                        <Clickable
                          as="img"
                          src={String(snapshot.image_url)}
                          alt={`${app_name} ${labels.snapshotLabel} ${index + 1}`}
                          loading="lazy"
                          decoding="async"
                          code={`openImageGalleryModal(${JSON.stringify(gallery)}, ${index})`}
                        />
                      ) : (
                        <div className="app-details__snapshot-placeholder">
                          <ion-icon name="image-outline" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <figcaption>
                      {app_name} {labels.snapshotLabel} {index + 1} / {slide_count}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
            <button
              type="button"
              className="app-details__slide-btn app-details__slide-btn--next"
              aria-label={labels.next}
              hidden={single_page}
              disabled={active_page >= page_count - 1}
              onClick={() => scroll_to_page(active_page + 1)}
            >
              <ion-icon name="chevron-forward-outline" aria-hidden="true" />
            </button>
          </div>
          <div className="app-details__slideshow-foot">
            <div
              className="app-details__dots"
              role="tablist"
              aria-label={labels.snapshots}
              hidden={single_page}
            >
              {dots.map((page) => {
                const is_active = page === active_page;
                return (
                  <button
                    key={page}
                    type="button"
                    className={is_active ? "app-details__dot is-active" : "app-details__dot"}
                    role="tab"
                    aria-label={`${page + 1} / ${page_count}`}
                    aria-selected={is_active}
                    tabIndex={is_active ? 0 : -1}
                    onClick={() => scroll_to_page(page)}
                  />
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="app-details__more-empty">
          <span className="app-details__more-empty-icon">
            <ion-icon name="image-outline" aria-hidden="true" />
          </span>
          <strong>{labels.snapshots}</strong>
          <p>{empty_text}</p>
        </div>
      )}
    </section>
  );
}

export type AppTechRow = {
  key: string;
  icon: string;
  label: string;
  value: string;
};

export function AppTechList({
  title,
  count_label,
  rows,
}: {
  title: string;
  count_label: string;
  rows: AppTechRow[];
}) {
  const list_ref = useRef<HTMLDivElement>(null);
  const [reveal_state, set_reveal_state] = useState<"pending" | "visible" | "idle">("idle");

  useEffect(() => {
    const list = list_ref.current;
    if (!list || !rows.length) {
      return;
    }
    if (prefers_reduced_motion() || !("IntersectionObserver" in window)) {
      set_reveal_state("visible");
      return;
    }
    set_reveal_state("pending");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          set_reveal_state("visible");
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(list);
    return () => observer.disconnect();
  }, [rows.length]);

  return (
    <section className="app-details__section app-details__section--tech" aria-labelledby="appTechTitle">
      <div className="app-details__tech-head">
        <h2 id="appTechTitle">{title}</h2>
        <span className="app-details__tech-count">{count_label}</span>
      </div>
      <div
        ref={list_ref}
        className={
          reveal_state === "visible"
            ? "app-details__tech-list is-visible"
            : reveal_state === "pending"
              ? "app-details__tech-list is-reveal-pending"
              : "app-details__tech-list"
        }
      >
        {rows.map((row, index) => (
          <div
            key={`${row.key}-${index}`}
            className={`app-details__tech-row app-details__tech-row--${row.key}`}
            style={
              reveal_state === "pending"
                ? { transitionDelay: `${Math.min(index * 40, 320)}ms` }
                : undefined
            }
          >
            <span className="app-details__tech-icon">
              <ion-icon name={row.icon} aria-hidden="true" />
            </span>
            <span className="app-details__tech-label">{row.label}</span>
            <span className="app-details__tech-leader" aria-hidden="true" />
            <span className="app-details__tech-value">{row.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

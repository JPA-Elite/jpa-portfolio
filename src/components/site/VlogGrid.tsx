"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

export type VlogCardData = {
  id: string;
  video: string;
  title: string;
  description: string;
  tags: string[];
};

export type VlogGridLabels = {
  like: string;
  comment: string;
  share: string;
  shared: string;
  copied: string;
  error: string;
  shareDefaultTitle: string;
  shareDefaultText: string;
  sharePrompt: string;
  badge: string;
  tagsLabel: string;
  engagementAria: string;
};

type VlogCounts = {
  like_counts: number;
  comment_counts: number;
  is_liked: boolean;
};

type HeartParticle = {
  id: string;
  x: number;
  y: number;
  size: number;
  tx: number;
  ty: number;
};

type PlyrPlayer = {
  playing: boolean;
  pause: () => void;
  on: (event: string, callback: () => void) => void;
};

type PlyrConstructor = new (target: HTMLVideoElement) => PlyrPlayer;

type OpenModal = (
  file_src: string,
  title: string,
  description: string,
  type: string,
  enable_comments: boolean,
  selected_id: string,
) => void;

const EMPTY_COUNTS: VlogCounts = { like_counts: 0, comment_counts: 0, is_liked: false };

function format_number(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M+`;
  }
  if (value >= 1000) {
    return `${Math.floor(value / 1000)}k+`;
  }
  return value.toString();
}

function normalize_share_url(raw_url: string): string {
  if (!raw_url) {
    return window.location.href;
  }
  try {
    return new URL(raw_url, window.location.origin).href;
  } catch {
    return window.location.href;
  }
}

function read_open_modal(): OpenModal | null {
  const fn = (window as unknown as { openModal?: OpenModal }).openModal;
  return typeof fn === "function" ? fn : null;
}

function VlogCard({
  item,
  labels,
  counts,
  on_counts,
  ensure_player,
}: {
  item: VlogCardData;
  labels: VlogGridLabels;
  counts: VlogCounts;
  on_counts: (id: string, next: VlogCounts) => void;
  ensure_player: (video: HTMLVideoElement) => PlyrPlayer | null;
}) {
  const card_ref = useRef<HTMLElement>(null);
  const video_ref = useRef<HTMLVideoElement>(null);
  const like_ref = useRef<HTMLButtonElement>(null);
  const [video_loaded, set_video_loaded] = useState(false);
  const [skeleton_removed, set_skeleton_removed] = useState(false);
  const [share_label, set_share_label] = useState(labels.share);
  const [hearts, set_hearts] = useState<HeartParticle[]>([]);

  useEffect(() => {
    const video = video_ref.current;
    if (!video) {
      return;
    }
    if (video.readyState >= 1) {
      set_video_loaded(true);
      return;
    }
    const hide = () => set_video_loaded(true);
    video.addEventListener("loadedmetadata", hide);
    video.addEventListener("loadeddata", hide);
    video.addEventListener("canplay", hide);
    video.addEventListener("error", hide);
    const timer = setTimeout(hide, 8000);
    return () => {
      video.removeEventListener("loadedmetadata", hide);
      video.removeEventListener("loadeddata", hide);
      video.removeEventListener("canplay", hide);
      video.removeEventListener("error", hide);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!video_loaded) {
      return;
    }
    const timer = setTimeout(() => set_skeleton_removed(true), 400);
    return () => clearTimeout(timer);
  }, [video_loaded]);

  useEffect(() => {
    const video = video_ref.current;
    if (!video) {
      return;
    }
    if (!("IntersectionObserver" in window)) {
      ensure_player(video);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          ensure_player(video);
          observer.unobserve(video);
        }
      },
      { rootMargin: "200px 0px", threshold: 0.01 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [ensure_player]);

  useEffect(() => {
    if (share_label === labels.share) {
      return;
    }
    const timer = setTimeout(() => set_share_label(labels.share), 1200);
    return () => clearTimeout(timer);
  }, [share_label, labels.share]);

  const open_modal = useCallback(() => {
    read_open_modal()?.(item.video, item.title, item.description, "imageModal", true, item.id);
  }, [item]);

  const spawn_hearts = useCallback(() => {
    const card = card_ref.current;
    const button = like_ref.current;
    if (!card || !button) {
      return;
    }
    const rect = button.getBoundingClientRect();
    const card_rect = card.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - card_rect.left;
    const y = rect.top + rect.height / 2 - card_rect.top;
    const stamp = Date.now();
    const created: HeartParticle[] = Array.from({ length: 6 }, (_, index) => ({
      id: `${stamp}-${index}`,
      x,
      y,
      size: 10 + Math.random() * 10,
      tx: (Math.random() - 0.5) * 120,
      ty: -30 - Math.random() * 80,
    }));
    set_hearts((current) => [...current, ...created]);
    setTimeout(() => {
      const removed = new Set(created.map((particle) => particle.id));
      set_hearts((current) => current.filter((particle) => !removed.has(particle.id)));
    }, 700);
  }, []);

  const toggle_like = useCallback(async () => {
    const next_liked = !counts.is_liked;
    const base = counts.like_counts;
    on_counts(item.id, {
      like_counts: next_liked ? base + 1 : Math.max(0, base - 1),
      comment_counts: counts.comment_counts,
      is_liked: next_liked,
    });
    if (next_liked) {
      spawn_hearts();
    }
    try {
      const form = new FormData();
      form.append("vlog_id", JSON.stringify(item.id));
      const response = await fetch("/api/vlog-like", { method: "POST", body: form });
      if (!response.ok) {
        throw new Error("Failed to toggle vlog like");
      }
      const payload = (await response.json()) as { data?: { like?: boolean } };
      const liked = payload.data?.like === true;
      on_counts(item.id, {
        like_counts: liked ? base + 1 : Math.max(0, base - 1),
        comment_counts: counts.comment_counts,
        is_liked: liked,
      });
    } catch {
      on_counts(item.id, counts);
    }
  }, [counts, item.id, on_counts, spawn_hearts]);

  const share = useCallback(async () => {
    const title = item.title || labels.shareDefaultTitle;
    const text = item.description || labels.shareDefaultText;
    const url = normalize_share_url(item.video);
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        set_share_label(labels.shared);
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        set_share_label(labels.copied);
        return;
      }
      window.prompt(labels.sharePrompt, url);
    } catch (error) {
      if ((error as Error | null)?.name === "AbortError") {
        return;
      }
      set_share_label(labels.error);
    }
  }, [item, labels]);

  return (
    <article ref={card_ref} className="video-item" data-vlog-id={item.id}>
      {hearts.map((particle) => (
        <div
          key={particle.id}
          className="heart-particle"
          style={
            {
              position: "absolute",
              left: particle.x,
              top: particle.y,
              color: "#fb7299",
              fontSize: particle.size,
              pointerEvents: "none",
              zIndex: 100,
              animation: "heartBurst 0.7s ease-out forwards",
              "--tx": `${particle.tx}px`,
              "--ty": `${particle.ty}px`,
            } as CSSProperties
          }
        >
          <ion-icon name="heart" />
        </div>
      ))}
      <div className="video-frame">
        {!skeleton_removed ? (
          <div
            className={video_loaded ? "media-skeleton is-hidden" : "media-skeleton"}
            aria-hidden="true"
          />
        ) : null}
        <video ref={video_ref} className="player" playsInline controls preload="metadata">
          <source src={item.video} type="video/mp4" />
        </video>
        <div className="video-frame__overlay">
          <span className="video-pill video-pill--accent">
            <ion-icon name="tv-outline" />
            {labels.badge}
          </span>
          {item.tags.length ? (
            <span className="video-pill">
              <ion-icon name="pricetags-outline" />
              {item.tags.length} {labels.tagsLabel}
            </span>
          ) : null}
          <div className="video-count-badges" aria-label={labels.engagementAria}>
            <span
              className={
                counts.is_liked
                  ? "video-count-badge video-count-badge--like is-active"
                  : "video-count-badge video-count-badge--like"
              }
            >
              <ion-icon name={counts.is_liked ? "heart" : "heart-outline"} />
              <span className="like-count" data-raw={counts.like_counts}>
                {format_number(counts.like_counts)}
              </span>
            </span>
            <span className="video-count-badge">
              <ion-icon name="chatbubble-outline" />
              <span className="comment-count" data-raw={counts.comment_counts}>
                {format_number(counts.comment_counts)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="video-content">
        <h3 className="video-title">{item.title}</h3>
        <p className="video-description">{item.description}</p>
        {item.tags.length ? (
          <div className="tags">
            {item.tags.map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
        <div className="vlog-actions">
          <button
            ref={like_ref}
            type="button"
            className={counts.is_liked ? "action-btn like-btn liked" : "action-btn like-btn"}
            data-vlog-id={item.id}
            onClick={() => {
              void toggle_like();
            }}
          >
            <ion-icon name={counts.is_liked ? "heart" : "heart-outline"} />
            <span className="like-text">{labels.like}</span>
          </button>
          <button type="button" className="action-btn comment-btn" onClick={open_modal}>
            <ion-icon name="chatbubbles-outline" /> {labels.comment}
          </button>
          <button
            type="button"
            className="action-btn relay-btn"
            data-share-title={item.title}
            data-share-text={item.description}
            data-share-url={item.video}
            onClick={() => {
              void share();
            }}
          >
            <ion-icon name="share-social-outline" />
            <span className="action-state-label">{share_label}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function VlogGrid({
  items,
  labels,
}: {
  items: VlogCardData[];
  labels: VlogGridLabels;
}) {
  const [counts, set_counts] = useState<Record<string, VlogCounts>>({});
  const players_ref = useRef<Map<HTMLVideoElement, PlyrPlayer>>(new Map());
  const opened_ref = useRef(false);
  const ids = useMemo(() => items.map((item) => item.id), [items]);

  const ensure_player = useCallback((video: HTMLVideoElement) => {
    const existing = players_ref.current.get(video);
    if (existing) {
      return existing;
    }
    const Constructor = (window as unknown as { Plyr?: PlyrConstructor }).Plyr;
    if (typeof Constructor !== "function") {
      return null;
    }
    const player = new Constructor(video);
    player.on("play", () => {
      players_ref.current.forEach((other) => {
        if (other !== player && other.playing) {
          other.pause();
        }
      });
    });
    players_ref.current.set(video, player);
    return player;
  }, []);

  const update_counts = useCallback((id: string, next: VlogCounts) => {
    set_counts((current) => ({ ...current, [id]: next }));
  }, []);

  useEffect(() => {
    if (!ids.length) {
      return;
    }
    let cancelled = false;
    const merge = (entries: Record<string, VlogCounts>) => {
      if (cancelled) {
        return;
      }
      set_counts((current) => ({ ...current, ...entries }));
    };
    const load = async () => {
      try {
        const params = new URLSearchParams({ vlog_ids: ids.join(",") });
        const response = await fetch(`/api/vlog-like/counts/batch?${params.toString()}`);
        if (!response.ok) {
          throw new Error("Failed to fetch vlog counts");
        }
        const payload = (await response.json()) as { items?: Record<string, VlogCounts> };
        merge(payload.items ?? {});
      } catch {
        for (const id of ids) {
          try {
            const response = await fetch(
              `/api/vlog-like/counts?vlog_id=${encodeURIComponent(id)}`,
            );
            if (!response.ok) {
              continue;
            }
            const payload = (await response.json()) as Partial<VlogCounts>;
            merge({
              [id]: {
                like_counts: Number(payload.like_counts ?? 0),
                comment_counts: Number(payload.comment_counts ?? 0),
                is_liked: Boolean(payload.is_liked),
              },
            });
          } catch {
            continue;
          }
        }
      }
    };
    let idle: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if ("requestIdleCallback" in window) {
      idle = window.requestIdleCallback(() => void load(), { timeout: 1200 });
    } else {
      timer = setTimeout(() => void load(), 0);
    }
    return () => {
      cancelled = true;
      if (idle !== null) {
        window.cancelIdleCallback(idle);
      }
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [ids]);

  const open_from_url = useCallback(() => {
    if (opened_ref.current || window.location.hash !== "#comments") {
      return;
    }
    const vlog_id = new URLSearchParams(window.location.search).get("vlog_id");
    if (!vlog_id) {
      return;
    }
    const item = items.find((entry) => entry.id === vlog_id);
    const open_modal = read_open_modal();
    if (!item || !open_modal) {
      return;
    }
    opened_ref.current = true;
    open_modal(item.video, item.title, item.description, "imageModal", true, item.id);
  }, [items]);

  useEffect(() => {
    open_from_url();
    const on_load = () => open_from_url();
    const on_pageshow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        opened_ref.current = false;
        open_from_url();
      }
    };
    window.addEventListener("load", on_load);
    window.addEventListener("pageshow", on_pageshow);
    return () => {
      window.removeEventListener("load", on_load);
      window.removeEventListener("pageshow", on_pageshow);
    };
  }, [open_from_url]);

  return (
    <div className="video-container">
      {items.map((item) => (
        <VlogCard
          key={item.id}
          item={item}
          labels={labels}
          counts={counts[item.id] ?? EMPTY_COUNTS}
          on_counts={update_counts}
          ensure_player={ensure_player}
        />
      ))}
    </div>
  );
}

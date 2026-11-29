"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

export type GalleryCardData = {
  id: string;
  image: string;
  title: string;
  description: string;
  tags: string[];
  eager: boolean;
};

export type GalleryGridLabels = {
  like: string;
  comment: string;
  share: string;
  shared: string;
  copied: string;
  error: string;
  shareDefaultTitle: string;
  shareDefaultText: string;
  sharePrompt: string;
  imageBadge: string;
  tagsLabel: string;
  engagementAria: string;
};

type GalleryCounts = {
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

const EMPTY_COUNTS: GalleryCounts = { like_counts: 0, comment_counts: 0, is_liked: false };

type OpenModal = (
  file_src: string,
  title: string,
  description: string,
  type: string,
  enable_comments: boolean,
  selected_id: string,
) => void;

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

function GalleryCard({
  item,
  labels,
  counts,
  on_counts,
}: {
  item: GalleryCardData;
  labels: GalleryGridLabels;
  counts: GalleryCounts;
  on_counts: (id: string, next: GalleryCounts) => void;
}) {
  const card_ref = useRef<HTMLElement>(null);
  const image_ref = useRef<HTMLImageElement>(null);
  const like_ref = useRef<HTMLButtonElement>(null);
  const [visible, set_visible] = useState(false);
  const [image_loaded, set_image_loaded] = useState(false);
  const [skeleton_removed, set_skeleton_removed] = useState(false);
  const [share_label, set_share_label] = useState(labels.share);
  const [hearts, set_hearts] = useState<HeartParticle[]>([]);

  useEffect(() => {
    const card = card_ref.current;
    if (!card) {
      return;
    }
    if (!("IntersectionObserver" in window)) {
      set_visible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          set_visible(entry.isIntersecting);
        }
      },
      { rootMargin: "120px 0px", threshold: 0.01 },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const image = image_ref.current;
    if (image?.complete && image.naturalWidth > 0) {
      set_image_loaded(true);
    }
  }, []);

  useEffect(() => {
    if (!image_loaded) {
      return;
    }
    const timer = setTimeout(() => set_skeleton_removed(true), 400);
    return () => clearTimeout(timer);
  }, [image_loaded]);

  useEffect(() => {
    if (share_label === labels.share) {
      return;
    }
    const timer = setTimeout(() => set_share_label(labels.share), 1200);
    return () => clearTimeout(timer);
  }, [share_label, labels.share]);

  const open_modal = useCallback(() => {
    read_open_modal()?.(item.image, item.title, item.description, "imageModal", true, item.id);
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
    const optimistic: GalleryCounts = {
      like_counts: next_liked ? base + 1 : Math.max(0, base - 1),
      comment_counts: counts.comment_counts,
      is_liked: next_liked,
    };
    on_counts(item.id, optimistic);
    if (next_liked) {
      spawn_hearts();
    }
    try {
      const form = new FormData();
      form.append("gallery_id", JSON.stringify(item.id));
      const response = await fetch("/api/gallery-like", { method: "POST", body: form });
      if (!response.ok) {
        throw new Error("Failed to toggle gallery like");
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
    const url = normalize_share_url(item.image);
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
    <article
      ref={card_ref}
      className={visible ? "gallery-item is-visible" : "gallery-item"}
      data-gallery-id={item.id}
    >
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
      <div className="gallery-frame">
        {!skeleton_removed ? (
          <div
            className={image_loaded ? "media-skeleton is-hidden" : "media-skeleton"}
            aria-hidden="true"
          />
        ) : null}
        <img
          ref={image_ref}
          src={item.image}
          alt={item.title}
          className="gallery-image"
          loading={item.eager ? "eager" : "lazy"}
          fetchPriority={item.eager ? "high" : "auto"}
          decoding="async"
          onClick={open_modal}
          onLoad={() => set_image_loaded(true)}
          onError={() => set_image_loaded(true)}
        />
        <div className="gallery-frame__overlay">
          <span className="gallery-pill gallery-pill--accent">
            <ion-icon name="image-outline" />
            {labels.imageBadge}
          </span>
          {item.tags.length ? (
            <span className="gallery-pill">
              <ion-icon name="pricetags-outline" />
              {item.tags.length} {labels.tagsLabel}
            </span>
          ) : null}
          <div className="gallery-count-badges" aria-label={labels.engagementAria}>
            <span
              className={
                counts.is_liked
                  ? "gallery-count-badge gallery-count-badge--like is-active"
                  : "gallery-count-badge gallery-count-badge--like"
              }
            >
              <ion-icon name={counts.is_liked ? "heart" : "heart-outline"} />
              <span className="like-count" data-raw={counts.like_counts}>
                {format_number(counts.like_counts)}
              </span>
            </span>
            <span className="gallery-count-badge">
              <ion-icon name="chatbubble-outline" />
              <span className="comment-count" data-raw={counts.comment_counts}>
                {format_number(counts.comment_counts)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="gallery-content">
        <h3 className="gallery-title">{item.title}</h3>
        <p className="description">{item.description}</p>
        {item.tags.length ? (
          <div className="tags">
            {item.tags.map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
        <div className="gallery-actions">
          <button
            ref={like_ref}
            type="button"
            className={counts.is_liked ? "action-btn like-btn liked" : "action-btn like-btn"}
            data-gallery-id={item.id}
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
            data-share-url={item.image}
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

export function GalleryGrid({
  items,
  labels,
}: {
  items: GalleryCardData[];
  labels: GalleryGridLabels;
}) {
  const [counts, set_counts] = useState<Record<string, GalleryCounts>>({});
  const opened_ref = useRef(false);
  const ids = useMemo(() => items.map((item) => item.id), [items]);

  const update_counts = useCallback((id: string, next: GalleryCounts) => {
    set_counts((current) => ({ ...current, [id]: next }));
  }, []);

  useEffect(() => {
    if (!ids.length) {
      return;
    }
    let cancelled = false;
    const merge = (entries: Record<string, GalleryCounts>) => {
      if (cancelled) {
        return;
      }
      set_counts((current) => ({ ...current, ...entries }));
    };
    const load = async () => {
      try {
        const params = new URLSearchParams({ gallery_ids: ids.join(",") });
        const response = await fetch(`/api/gallery-like/counts/batch?${params.toString()}`);
        if (!response.ok) {
          throw new Error("Failed to fetch gallery counts");
        }
        const payload = (await response.json()) as { items?: Record<string, GalleryCounts> };
        merge(payload.items ?? {});
      } catch {
        for (const id of ids) {
          try {
            const response = await fetch(
              `/api/gallery-like/counts?gallery_id=${encodeURIComponent(id)}`,
            );
            if (!response.ok) {
              continue;
            }
            const payload = (await response.json()) as Partial<GalleryCounts>;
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
    void load();
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const open_from_url = useCallback(() => {
    if (opened_ref.current || window.location.hash !== "#comments") {
      return;
    }
    const gallery_id = new URLSearchParams(window.location.search).get("gallery_id");
    if (!gallery_id) {
      return;
    }
    const item = items.find((entry) => entry.id === gallery_id);
    const open_modal = read_open_modal();
    if (!item || !open_modal) {
      return;
    }
    opened_ref.current = true;
    open_modal(item.image, item.title, item.description, "imageModal", true, item.id);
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
    <div className="gallery-container">
      {items.map((item) => (
        <GalleryCard
          key={item.id}
          item={item}
          labels={labels}
          counts={counts[item.id] ?? EMPTY_COUNTS}
          on_counts={update_counts}
        />
      ))}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState, useRef, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { PROFILE_IMAGE } from "@/core/configurations";
import { DEFAULT_AVATAR_URL, PRESET_AVATARS } from "@/constants/avatars";
import { Clickable } from "@/components/site/Clickable";

type Translate = (msgid: string) => string;

declare global {
  interface Window {
    showLoading?: () => void;
    hideLoading?: () => void;
    showTripleLoading?: () => void;
    hideTripleLoading?: () => void;
    openConfirmModal?: (options?: ConfirmModalOptions) => void;
    closeConfirmModal?: () => void;
    openModal?: (coverImage: unknown, title: unknown, subtitle: unknown, targetModal: unknown, openSlides?: boolean, slidesData?: unknown, startIndex?: unknown) => void;
    closeModal?: () => void;
    openImageGalleryModal?: (items: unknown[], startIndex?: number, meta?: unknown) => void;
    openProjectSlidesModal?: (slides: unknown[], startIndex?: number, meta?: unknown) => void;
    moveImageModalSlide?: (direction?: number) => void;
    moveSlide?: (direction?: number) => void;
    toggleChatbox?: () => void;
    toggleChatMute?: () => void;
    toggleChatMaximize?: () => void;
    toggleChatOptions?: () => void;
  }
}

const COMMENTS_PER_PAGE = 100;
const MAX_COMMENT_LENGTH = 1000;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const PROFILE_MODAL_MIN_SIZE = 220;
const PROFILE_MODAL_MAX_SIZE = 720;

const DEFAULT_AVATAR = DEFAULT_AVATAR_URL;

const COMMENT_EMOJIS = ["😀", "😂", "😍", "😎", "🥹", "🔥", "✨", "👏", "❤️", "👍", "🙏", "🎉"];

type CommentItem = {
  _id: string;
  author_name: string;
  text: string;
  created_at: string | Date;
  is_own: boolean;
  is_liked: boolean;
  liked_ips?: string[];
  like_count?: number;
  avatar_url?: string;
};

type ProfileState = {
  display_name: string | null;
  avatar_url: string | null;
};

type GallerySlide = {
  src: string;
  title: string;
  description: string;
};

type StoryMeta = {
  title: string;
  description: string;
  stack: string[];
  demo_url: string;
  repo_url: string;
};

type ImageModalState = {
  open: boolean;
  src: string;
  title: string;
  description: string;
  enable_comments: boolean;
  selected_id: string;
  gallery: GallerySlide[];
  gallery_index: number;
  story: StoryMeta | null;
};

function create_visibility_store() {
  let visible = false;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get(): boolean {
      return visible;
    },
    set(next: boolean): void {
      if (visible === next) return;
      visible = next;
      for (const listener of listeners) listener();
    },
  };
}

const loading_store = create_visibility_store();
const triple_loading_store = create_visibility_store();

const CLOSED_IMAGE_MODAL: ImageModalState = {
  open: false,
  src: "",
  title: "",
  description: "",
  enable_comments: false,
  selected_id: "",
  gallery: [],
  gallery_index: 0,
  story: null,
};

let image_modal_state: ImageModalState = CLOSED_IMAGE_MODAL;
const image_modal_listeners = new Set<() => void>();

function set_image_modal(next: Partial<ImageModalState>): void {
  image_modal_state = { ...image_modal_state, ...next };
  for (const listener of image_modal_listeners) listener();
}

function subscribe_image_modal(listener: () => void): () => void {
  image_modal_listeners.add(listener);
  return () => {
    image_modal_listeners.delete(listener);
  };
}

function get_image_modal(): ImageModalState {
  return image_modal_state;
}

function localized_slide_text(value: unknown, locale: string, fallback: string): string {
  if (value && typeof value === "object") {
    const map = value as Record<string, unknown>;
    const direct = map[locale] ?? map[locale.toLowerCase()] ?? map.en;
    if (typeof direct === "string" && direct.trim()) return direct.trim();
    return fallback;
  }
  if (typeof value === "string" && value.trim()) return value.trim();
  return fallback;
}

function normalize_gallery_items(items: unknown): GallerySlide[] {
  if (!Array.isArray(items)) return [];
  const slides: GallerySlide[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const src = String(item.image_url ?? item.src ?? "").trim();
    if (!src) continue;
    slides.push({
      src,
      title: String(item.title ?? "").trim(),
      description: String(item.caption ?? item.description ?? "").trim(),
    });
  }
  return slides;
}

function normalize_slides(slides: unknown): GallerySlide[] {
  if (!Array.isArray(slides)) return [];
  const locale = (window as unknown as { pageLocale?: string }).pageLocale ?? "en";
  const result: GallerySlide[] = [];
  for (const raw of slides) {
    if (!raw || typeof raw !== "object") continue;
    const slide = raw as Record<string, unknown>;
    const src = String(slide.src ?? slide.image_url ?? "").trim();
    if (!src) continue;
    result.push({
      src,
      title: localized_slide_text(slide.titles ?? slide.title, locale, ""),
      description: localized_slide_text(slide.descriptions ?? slide.description, locale, ""),
    });
  }
  return result;
}

function normalize_story_meta(meta: unknown): StoryMeta | null {
  if (!meta || typeof meta !== "object") return null;
  const value = meta as Record<string, unknown>;
  const title = String(value.title ?? "").trim();
  const description = String(value.description ?? "").trim();
  const stack = String(value.stack ?? "")
    .split("•")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 8);
  const demo_url = String(value.demo_url ?? "").trim();
  const repo_url = String(value.repo_url ?? "").trim();
  if (!title && !description && !stack.length && !demo_url && !repo_url) return null;
  return { title, description, stack, demo_url, repo_url };
}

export function open_image_modal(
  cover_image: unknown,
  title: unknown,
  subtitle: unknown,
  _target_modal?: unknown,
  open_slides = false,
  slides_data: unknown = null,
): void {
  set_image_modal({
    open: true,
    src: String(cover_image ?? ""),
    title: String(title ?? ""),
    description: String(subtitle ?? ""),
    enable_comments: Boolean(open_slides),
    selected_id: slides_data === null || slides_data === undefined ? "" : String(slides_data),
    gallery: [],
    gallery_index: 0,
    story: null,
  });
}

export function move_image_gallery(direction = 1): void {
  const gallery = image_modal_state.gallery;
  if (gallery.length < 2) return;
  const index = (image_modal_state.gallery_index + (Number(direction) || 0) + gallery.length) % gallery.length;
  const slide = gallery[index];
  set_image_modal({
    gallery_index: index,
    src: slide.src,
    title: slide.title,
    description: slide.description,
  });
}

export function open_image_gallery(
  items: unknown,
  start_index = 0,
  meta: unknown = null,
): void {
  const gallery = normalize_gallery_items(items);
  if (!gallery.length) return;
  const index = Math.max(0, Math.min(Number(start_index) || 0, gallery.length - 1));
  const slide = gallery[index];
  set_image_modal({
    open: true,
    src: slide.src,
    title: slide.title,
    description: slide.description,
    enable_comments: false,
    selected_id: "",
    gallery,
    gallery_index: index,
    story: normalize_story_meta(meta),
  });
}

export function open_project_slides(
  slides: unknown,
  start_index = 0,
  meta: unknown = null,
): void {
  const gallery = normalize_slides(slides);
  if (!gallery.length) return;
  const index = Math.max(0, Math.min(Number(start_index) || 0, gallery.length - 1));
  const slide = gallery[index];
  set_image_modal({
    open: true,
    src: slide.src,
    title: slide.title,
    description: slide.description,
    enable_comments: false,
    selected_id: "",
    gallery,
    gallery_index: index,
    story: normalize_story_meta(meta),
  });
}

const EMPTY_PROFILE: ProfileState = { display_name: null, avatar_url: null };

let profile_state: ProfileState = EMPTY_PROFILE;
const profile_listeners = new Set<() => void>();

function set_profile(next: Partial<ProfileState>): void {
  profile_state = { ...profile_state, ...next };
  for (const listener of profile_listeners) listener();
}

function subscribe_profile(listener: () => void): () => void {
  profile_listeners.add(listener);
  return () => {
    profile_listeners.delete(listener);
  };
}

function get_profile(): ProfileState {
  return profile_state;
}

let name_edit_open = false;
const name_edit_listeners = new Set<() => void>();

function set_name_edit_open(next: boolean): void {
  if (name_edit_open === next) return;
  name_edit_open = next;
  for (const listener of name_edit_listeners) listener();
}

function subscribe_name_edit(listener: () => void): () => void {
  name_edit_listeners.add(listener);
  return () => {
    name_edit_listeners.delete(listener);
  };
}

function get_name_edit_open(): boolean {
  return name_edit_open;
}

function comment_base_url(): string {
  const base = (window as unknown as { baseUrl?: string }).baseUrl;
  return base ? String(base) : "gallery-comments";
}

function comment_id_type(): string {
  const id_type = (window as unknown as { idType?: string }).idType;
  return id_type ? String(id_type) : "gallery_id";
}

function is_video_file(file_src: string): boolean {
  if (!file_src) return false;
  const clean = file_src.split("?")[0].split("#")[0];
  const extension = clean.split(".").pop()?.toLowerCase() ?? "";
  return ["mp4", "mov", "avi", "mkv", "webm", "flv", "wmv", "mpeg", "mpg", "3gp"].includes(
    extension,
  );
}

function like_count(comment: CommentItem): number {
  if (typeof comment.like_count === "number") return comment.like_count;
  return Array.isArray(comment.liked_ips) ? comment.liked_ips.length : 0;
}

export function LoadingSpinner() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const visible = useSyncExternalStore(
    loading_store.subscribe,
    loading_store.get,
    () => false
  );

  useEffect(() => {
    window.showLoading = () => loading_store.set(true);
    window.hideLoading = () => loading_store.set(false);
  }, []);

  return (
    <div
      ref={overlayRef}
      id="loading-overlay"
      className="loading-overlay"
      style={{ display: visible ? "flex" : "none" }}
    >
      <div className="loading-spinner" />
    </div>
  );
}

export function TripleLoading() {
  const loaderRef = useRef<HTMLDivElement>(null);
  const visible = useSyncExternalStore(
    triple_loading_store.subscribe,
    triple_loading_store.get,
    () => false
  );

  useEffect(() => {
    window.showTripleLoading = () => triple_loading_store.set(true);
    window.hideTripleLoading = () => triple_loading_store.set(false);
  }, []);

  return (
    <div ref={loaderRef} className="dots-loader" style={{ display: visible ? "flex" : "none" }}>
      <div className="dot" />
      <div className="dot" />
      <div className="dot" />
    </div>
  );
}

export function ImageModal({ t }: { t: Translate }) {
  const modal = useSyncExternalStore(subscribe_image_modal, get_image_modal, () => CLOSED_IMAGE_MODAL);
  const profile = useSyncExternalStore(subscribe_profile, get_profile, () => EMPTY_PROFILE);
  const [comments, set_comments] = useState<CommentItem[]>([]);
  const [total, set_total] = useState(0);
  const [comment_text, set_comment_text] = useState("");
  const [emoji_open, set_emoji_open] = useState(false);
  const [liking_comments, set_liking_comments] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [profile_card, set_profile_card] = useState<{
    name: string;
    avatar: string;
    is_own: boolean;
  } | null>(null);
  const [profile_size, set_profile_size] = useState<{ width: number; height: number } | null>(null);
  const profile_resize_ref = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const comments_request_ref = useRef(0);
  const recognition_ref = useRef<{ stop?: () => void } | null>(null);

  const load_comments = useCallback(async (selected_id: string) => {
    if (!selected_id) {
      set_comments([]);
      set_total(0);
      return;
    }
    const base = comment_base_url();
    const id_type = comment_id_type();
    const request_id = ++comments_request_ref.current;
    const params = new URLSearchParams({
      [id_type]: selected_id,
      page: "1",
      limit: String(COMMENTS_PER_PAGE),
    });

    try {
      const response = await fetch(`/api/${base}?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to load comments");
      const data = (await response.json()) as {
        comments?: CommentItem[];
        total?: number;
        display_name?: string | null;
        avatar_url?: string | null;
      };
      if (request_id !== comments_request_ref.current) return;
      const list = Array.isArray(data.comments) ? [...data.comments].reverse() : [];
      set_comments(list);
      set_total(Number(data.total ?? list.length));
      const next_profile: Partial<ProfileState> = {};
      if (typeof data.display_name === "string" && data.display_name.trim() !== "") {
        next_profile.display_name = data.display_name;
      }
      if (typeof data.avatar_url === "string" && data.avatar_url.trim() !== "") {
        next_profile.avatar_url = data.avatar_url;
      }
      if (Object.keys(next_profile).length) set_profile(next_profile);
    } catch (error) {
      if (request_id !== comments_request_ref.current) return;
      console.error(error);
      set_comments([]);
      set_total(0);
    }
  }, []);

  useEffect(() => {
    window.openModal = open_image_modal;
    window.closeModal = () => {
      set_emoji_open(false);
      set_image_modal({ open: false, enable_comments: false, selected_id: "" });
    };
    window.moveImageModalSlide = (direction = 1) => move_image_gallery(direction);
    window.moveSlide = () => {};
    window.openImageGalleryModal = (items, start_index = 0, meta) =>
      open_image_gallery(items, start_index, meta);
    window.openProjectSlidesModal = (slides, start_index = 0, meta) =>
      open_project_slides(slides, start_index, meta);
  }, []);

  useEffect(() => {
    if (!modal.open || modal.gallery.length < 2) return;
    const on_keydown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        move_image_gallery(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        move_image_gallery(1);
      }
    };
    document.addEventListener("keydown", on_keydown);
    return () => document.removeEventListener("keydown", on_keydown);
  }, [modal.open, modal.gallery.length]);

  useEffect(() => {
    if (!modal.open) return;
    set_emoji_open(false);
    set_comment_text("");
    set_comments([]);
    set_total(0);
    set_profile_card(null);
    set_profile_size(null);
    set_liking_comments({});
  }, [modal.open, modal.selected_id]);

  useEffect(() => {
    if (!modal.open || !modal.enable_comments || !modal.selected_id) return;
    void load_comments(modal.selected_id);
  }, [modal.open, modal.enable_comments, modal.selected_id, load_comments]);

  useEffect(() => {
    const refresh = () => {
      if (modal.open && modal.enable_comments && modal.selected_id) {
        void load_comments(modal.selected_id);
      }
    };
    window.addEventListener("comments:refresh", refresh);
    return () => window.removeEventListener("comments:refresh", refresh);
  }, [load_comments, modal.enable_comments, modal.open, modal.selected_id]);

  const submit_comment = useCallback(async () => {
    const text = comment_text.trim();
    if (!text || !modal.selected_id || submitting) return;
    if (text.length > MAX_COMMENT_LENGTH) {
      (window as unknown as { notify?: (message: string, type?: string) => void }).notify?.(
        t("Modal_Comment_Too_Long"),
        "warning",
      );
      return;
    }

    const base = comment_base_url();
    const id_type = comment_id_type();
    const body: Record<string, unknown> = { text };
    body[id_type] = modal.selected_id;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/${base}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("Failed to submit comment");
      set_comment_text("");
      await load_comments(modal.selected_id);
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  }, [comment_text, load_comments, modal.selected_id, submitting, t]);

  const toggle_like = useCallback(async (comment_id: string) => {
    const base = comment_base_url();
    set_liking_comments((current) => ({ ...current, [comment_id]: true }));
    try {
      const response = await fetch(`/api/${base}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment_id }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { liked?: boolean; like_count?: number };
      set_comments((current) =>
        current.map((item) =>
          item._id === comment_id
            ? {
                ...item,
                is_liked: data.liked === true,
                like_count: Number(data.like_count ?? 0),
              }
            : item,
        ),
      );
    } catch (error) {
      console.error(error);
    } finally {
      set_liking_comments((current) => {
        const next = { ...current };
        delete next[comment_id];
        return next;
      });
    }
  }, []);

  const remove_comment = useCallback(
    (comment_id: string) => {
      if (typeof window.openConfirmModal !== "function") return;
      window.openConfirmModal({
        title: t("Modal_Delete_Comment_Title"),
        message: t("Modal_Delete_Comment_Msg"),
        confirmText: t("Action_Confirm"),
        onConfirm: async () => {
          const base = comment_base_url();
          try {
            const response = await fetch(`/api/${base}/${comment_id}`, { method: "DELETE" });
            if (!response.ok) return;
            set_comments((current) => current.filter((item) => item._id !== comment_id));
            set_total((current) => Math.max(0, current - 1));
          } catch (error) {
            console.error(error);
          }
        },
      });
    },
    [t],
  );

  const insert_emoji = useCallback((emoji: string) => {
    set_comment_text((current) => current + emoji);
    set_emoji_open(false);
  }, []);

  const toggle_mic = useCallback(() => {
    const speech_window = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((event: any) => void) | null;
        onend: (() => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => any;
    };
    const Recognition = speech_window.SpeechRecognition ?? speech_window.webkitSpeechRecognition;
    if (!Recognition) return;

    if (recognition_ref.current) {
      try {
        recognition_ref.current.stop?.();
      } catch {
        recognition_ref.current = null;
      }
      return;
    }

    const recognition = new Recognition();
    recognition_ref.current = recognition;
    let captured = "";
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      captured = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join(" ");
    };
    recognition.onend = () => {
      recognition_ref.current = null;
      if (!captured) return;
      const transcript = captured;
      captured = "";
      set_comment_text((current) => (current ? `${current} ${transcript}` : transcript));
    };
    recognition.onerror = () => {
      recognition_ref.current = null;
    };

    try {
      recognition.start();
    } catch {
      recognition_ref.current = null;
    }
  }, []);

  const close_profile_card = useCallback(() => {
    set_profile_card(null);
    set_profile_size(null);
  }, []);

  const start_profile_resize = useCallback((event: ReactPointerEvent<HTMLSpanElement>) => {
    const card = event.currentTarget.parentElement;
    if (!card) return;
    event.preventDefault();
    const rect = card.getBoundingClientRect();
    profile_resize_ref.current = {
      x: event.clientX,
      y: event.clientY,
      width: rect.width,
      height: rect.height,
    };
    set_profile_size({ width: rect.width, height: rect.height });
    event.currentTarget.setPointerCapture(event.pointerId);
  }, []);

  const move_profile_resize = useCallback((event: ReactPointerEvent<HTMLSpanElement>) => {
    const start = profile_resize_ref.current;
    if (!start) return;
    const width = start.width + (event.clientX - start.x) * 2;
    const height = start.height + (event.clientY - start.y) * 2;
    set_profile_size({
      width: Math.round(Math.min(Math.max(width, PROFILE_MODAL_MIN_SIZE), PROFILE_MODAL_MAX_SIZE)),
      height: Math.round(Math.min(Math.max(height, PROFILE_MODAL_MIN_SIZE), PROFILE_MODAL_MAX_SIZE)),
    });
  }, []);

  const end_profile_resize = useCallback((event: ReactPointerEvent<HTMLSpanElement>) => {
    if (!profile_resize_ref.current) return;
    profile_resize_ref.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  useEffect(() => {
    if (!profile_card) return;
    const on_keydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      set_profile_card(null);
      set_profile_size(null);
    };
    document.addEventListener("keydown", on_keydown);
    return () => document.removeEventListener("keydown", on_keydown);
  }, [profile_card]);

  const video = is_video_file(modal.src);  const show_gallery_nav = modal.open && !video && modal.gallery.length > 1;
  const commenter_avatar = profile.avatar_url || DEFAULT_AVATAR;

  return (
    <div id="imageModal" className="modal" style={{ display: modal.open ? "flex" : "none" }}>
      <Clickable
        type="button"
        id="imageModalPrev"
        className="image-modal-nav image-modal-nav--prev"
        onAction={(e) => { e.preventDefault(); move_image_gallery(-1); }}
        hidden={!show_gallery_nav}
        aria-label="Previous image"
      >
        <ion-icon name="chevron-back-outline" />
      </Clickable>
      <Clickable
        type="button"
        id="imageModalNext"
        className="image-modal-nav image-modal-nav--next"
        onAction={(e) => { e.preventDefault(); move_image_gallery(1); }}
        hidden={!show_gallery_nav}
        aria-label="Next image"
      >
        <ion-icon name="chevron-forward-outline" />
      </Clickable>
      <div
        className={
          "modal-content-container" +
          (modal.story ? " has-story" : "") +
          (modal.enable_comments ? " modal-content-container--split" : "")
        }
      >
        <Clickable as="div" className="close" onAction={(e) => { e.preventDefault(); window.closeModal?.(); }}>
          <ion-icon name="close-circle" />
        </Clickable>
        <img
          className="modal-content"
          id="modalImage"
          alt=""
          src={video ? undefined : modal.src || undefined}
          style={{ display: video ? "none" : "block" }}
        />
        <video
          className="player"
          style={{ display: video ? "block" : "none" }}
          id="modalVideo"
          src={video ? modal.src : undefined}
          autoPlay
          muted
          playsInline
        />
        <div id="caption" style={{ display: modal.story ? "none" : undefined }}>
          {modal.title ? <h3>{modal.title}</h3> : null}
          {modal.description ? <p>{modal.description}</p> : null}
        </div>
        <div
          id="imageModalGalleryCounter"
          className="image-modal-gallery-counter"
          hidden={!show_gallery_nav}
        >
          {show_gallery_nav ? `${modal.gallery_index + 1} / ${modal.gallery.length}` : ""}
        </div>
        <aside className="modal-story" id="modalStory" hidden={!modal.story}>
          <p className="modal-story__eyebrow">{t("Built_Apps_Eyebrow")}</p>
          <h3 id="modalStoryTitle">{modal.story?.title}</h3>
          <p id="modalStoryDescription">{modal.story?.description}</p>
          <div
            className="modal-story__stack"
            id="modalStoryStack"
            hidden={!modal.story?.stack.length}
          >
            {modal.story?.stack.map((tech) => (
              <span key={tech} className="modal-story__pill">
                {tech}
              </span>
            ))}
          </div>
          <div className="modal-story__actions">
            <a
              id="modalStoryDemo"
              className="modal-story__btn"
              href={modal.story?.demo_url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              hidden={!modal.story?.demo_url}
            >
              <ion-icon name="open-outline" />
              <span>{t("KP_Action_Demo")}</span>
            </a>
            <a
              id="modalStoryRepo"
              className="modal-story__btn modal-story__btn--secondary"
              href={modal.story?.repo_url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              hidden={!modal.story?.repo_url}
            >
              <ion-icon name="logo-github" />
              <span>{t("KP_Action_Repo")}</span>
            </a>
          </div>
        </aside>
        <div className="box-modal-container" style={{ display: "none" }}>
          <div id="customCarousel" className="carousel">
            <div className="carousel-indicators" id="carouselIndicators" />
            <div className="carousel-inner" id="carouselInner" />
            <Clickable className="carousel-control prev" onAction={(e) => { e.preventDefault(); }}>
              ‹
            </Clickable>
            <Clickable className="carousel-control next" onAction={(e) => { e.preventDefault(); }}>
              ›
            </Clickable>
          </div>
          <div id="carouselDescription" className="carousel-description">
            <h3 id="descriptionTitle" />
            <p id="descriptionText" />
          </div>
        </div>
      </div>
      <div
        className="comment-section"
        style={{ display: modal.enable_comments ? "flex" : "none" }}
      >
        <div className="comment-header">
          <span>
            {t("Modal_Comments_Label")} (<span id="commentCount">{total}</span>)
          </span>
          <div className="comment-header__actions">
            <button
              type="button"
              className="comment-header-edit-btn"
              id="commentHeaderEditBtn"
              aria-label={t("Modal_Edit_Profile_Aria")}
              title={t("Modal_Edit_Profile_Aria")}
              onClick={() => set_name_edit_open(true)}
            >
              <ion-icon name="pencil-outline" />
            </button>
            <Clickable
              type="button"
              className="comment-panel-toggle"
              id="commentPanelToggle"
              aria-expanded="false"
              hidden
              onAction={(e) => { e.preventDefault(); }}
            >
              <span className="comment-panel-toggle__label">Expand</span>
              <ion-icon name="chevron-up-outline" />
            </Clickable>
          </div>
        </div>
        <div className="comment-list">
          {comments.map((comment) => {
            const liked = Boolean(comment.is_liked);
            const is_liking = Boolean(liking_comments[comment._id]);
            return (
              <div
                key={comment._id}
                className="comment-item"
                data-comment-id={comment._id}
                data-is-own={comment.is_own ? "true" : "false"}
              >
                <button
                  type="button"
                  className="comment-avatar-btn"
                  aria-label={t("Modal_View_Avatar_Aria")}
                  title={t("Modal_View_Avatar_Aria")}
                  onClick={() =>
                    set_profile_card({
                      name: comment.author_name,
                      avatar: comment.avatar_url || DEFAULT_AVATAR,
                      is_own: comment.is_own,
                    })
                  }
                >
                  <img
                    src={comment.avatar_url || DEFAULT_AVATAR}
                    className="comment-avatar"
                    alt="Avatar"
                  />
                </button>
                <div className="comment-content">
                  <div className="comment-author-line">
                    <p className="comment-author">{comment.author_name}</p>
                  </div>
                  <p className="comment-text">{comment.text}</p>
                  <div className="comment-meta">
                    <u>{new Date(comment.created_at).toLocaleString()}</u>
                    <button
                      type="button"
                      className={`like-btn${liked ? " liked" : ""}${is_liking ? " is-loading" : ""}`}
                      aria-pressed={liked}
                      aria-busy={is_liking}
                      aria-label={t("Action_Like")}
                      title={t("Action_Like")}
                      disabled={is_liking}
                      onClick={() => {
                        void toggle_like(comment._id);
                      }}
                    >
                      {is_liking ? (
                        <span className="like-spinner" aria-hidden="true" />
                      ) : (
                        <ion-icon name={liked ? "heart" : "heart-outline"} />
                      )}
                      <span className="like-count">{like_count(comment)}</span>
                    </button>
                    {comment.is_own ? (
                      <u
                        className="comment-remove-btn"
                        title={t("Modal_Delete_Comment_Title")}
                        onClick={() => remove_comment(comment._id)}
                      >
                        {t("Modal_Remove_Comment_Label")}
                      </u>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="comment-input">
          <div className="comment-input-avatar">
            <button
              type="button"
              className="comment-avatar-btn"
              id="commenterAvatarBtn"
              aria-label={t("Modal_View_Avatar_Aria")}
              title={t("Modal_View_Avatar_Aria")}
              onClick={() =>
                set_profile_card({
                  name: profile.display_name ?? "",
                  avatar: commenter_avatar,
                  is_own: true,
                })
              }
            >
              <img id="commenterAvatar" src={commenter_avatar} alt="Your profile picture" />
            </button>
            <button
              type="button"
              className="commenter-edit-btn"
              id="commenterEditBtn"
              aria-label={t("Modal_Edit_Profile_Aria")}
              title={t("Modal_Edit_Profile_Aria")}
              onClick={() => set_name_edit_open(true)}
            >
              <ion-icon name="pencil-outline" />
            </button>
          </div>
          <div className="comment-input-field">
            <input
              type="text"
              id="commentBox"
              placeholder={t("Modal_Comment_Placeholder")}
              suppressHydrationWarning
              value={comment_text}
              onChange={(event) => set_comment_text(event.target.value)}
            />
            <button
              type="button"
              className="comment-mic-btn"
              id="commentMicToggle"
              aria-label={t("Modal_Insert_Voice")}
              aria-pressed="false"
              onClick={toggle_mic}
            >
              <ion-icon name="mic-outline" />
            </button>
            <button
              type="button"
              className="comment-emoji-btn"
              id="commentEmojiToggle"
              aria-label={t("Modal_Insert_Emoji")}
              aria-expanded={emoji_open ? "true" : "false"}
              onClick={() => set_emoji_open((current) => !current)}
            >
              <ion-icon name="happy-outline" />
            </button>
            <div className="comment-emoji-picker" id="commentEmojiPicker" hidden={!emoji_open}>
              {COMMENT_EMOJIS.map((emoji) => (
                <Clickable
                  key={emoji}
                  type="button"
                  onAction={(e) => { e.preventDefault(); insert_emoji(emoji); }}
                >
                  {emoji}
                </Clickable>
              ))}
            </div>
          </div>
          <button
            type="button"
            className={`send-btn${submitting ? " is-loading" : ""}`}
            aria-busy={submitting ? "true" : "false"}
            aria-label={t("Modal_Send")}
            disabled={submitting}
            onClick={() => { void submit_comment(); }}
          >
            {submitting ? null : t("Modal_Send")}
          </button>
        </div>
      </div>
      {profile_card ? (
        <div
          className="profile-photo-modal"
          id="profilePhotoModal"
          onClick={(event) => {
            if (event.target === event.currentTarget) close_profile_card();
          }}
        >
          <div
            className="comment-profile-card"
            id="commentProfileCard"
            role="dialog"
            aria-modal="true"
            aria-label={t("Modal_View_Avatar_Aria")}
            style={
              profile_size
                ? { width: `${profile_size.width}px`, height: `${profile_size.height}px` }
                : undefined
            }
          >
            <button
              type="button"
              className="comment-profile-card__close"
              aria-label="Close"
              onClick={close_profile_card}
            >
              <ion-icon name="close-outline" />
            </button>
            <div className="comment-profile-card__photo">
              <img
                className="comment-profile-card__avatar"
                src={profile_card.avatar}
                alt="Avatar"
              />
            </div>
            {profile_card.name ? (
              <p className="comment-profile-card__name">{profile_card.name}</p>
            ) : null}
            {profile_card.is_own ? (
              <button
                type="button"
                className="comment-profile-card__edit"
                onClick={() => {
                  close_profile_card();
                  set_name_edit_open(true);
                }}
              >
                <ion-icon name="pencil-outline" />
                <span>{t("Modal_Edit_Profile_Title")}</span>
              </button>
            ) : null}
            <span
              className="comment-profile-card__resize"
              aria-hidden="true"
              onPointerDown={start_profile_resize}
              onPointerMove={move_profile_resize}
              onPointerUp={end_profile_resize}
              onPointerCancel={end_profile_resize}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function NameEditModal({ t }: { t: Translate }) {
  const open = useSyncExternalStore(subscribe_name_edit, get_name_edit_open, () => false);
  const profile = useSyncExternalStore(subscribe_profile, get_profile, () => EMPTY_PROFILE);
  const image_modal = useSyncExternalStore(
    subscribe_image_modal,
    get_image_modal,
    () => CLOSED_IMAGE_MODAL,
  );
  const [name_value, setNameValue] = useState("");
  const [name_error, setNameError] = useState("");
  const [avatar_error, setAvatarError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [selecting_avatar, setSelectingAvatar] = useState<string | null>(null);
  const [deleting_all, setDeletingAll] = useState(false);
  const avatar_busy = uploading || removing || selecting_avatar !== null;
  const avatar_upload_ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setNameError("");
    setAvatarError("");
    setNameValue(profile.display_name ?? "");

    const sync_profile = async () => {
      try {
        const [name_response, avatar_response] = await Promise.all([
          fetch("/api/comment-username"),
          fetch("/api/comment-avatar"),
        ]);
        const name_data = (await name_response.json().catch(() => null)) as
          | { display_name?: string | null }
          | null;
        const avatar_data = (await avatar_response.json().catch(() => null)) as
          | { avatar_url?: string | null }
          | null;
        const next: Partial<ProfileState> = {};
        if (name_data && typeof name_data.display_name === "string" && name_data.display_name) {
          next.display_name = name_data.display_name;
          setNameValue(name_data.display_name);
        }
        if (avatar_data && typeof avatar_data.avatar_url === "string" && avatar_data.avatar_url) {
          next.avatar_url = avatar_data.avatar_url;
        }
        if (Object.keys(next).length) set_profile(next);
      } catch (error) {
        console.error(error);
      }
    };

    void sync_profile();
  }, [open, profile.display_name]);

  useEffect(() => {
    if (!open) return;
    const on_keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") set_name_edit_open(false);
    };
    document.addEventListener("keydown", on_keydown);
    return () => document.removeEventListener("keydown", on_keydown);
  }, [open]);

  const close = () => {
    setDeletingAll(false);
    set_name_edit_open(false);
  };

  const delete_all_comments = () => {
    if (deleting_all || !image_modal.selected_id) return;
    if (typeof window.openConfirmModal !== "function") return;
    window.openConfirmModal({
      title: t("Modal_Delete_All_Title"),
      message: t("Modal_Delete_All_Msg"),
      confirmText: t("Action_Confirm"),
      onConfirm: async () => {
        const base = comment_base_url();
        const id_type = comment_id_type();
        const body: Record<string, unknown> = {};
        body[id_type] = image_modal.selected_id;
        setDeletingAll(true);
        try {
          const response = await fetch(`/api/${base}/delete-all`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!response.ok) return;
          window.dispatchEvent(new Event("comments:refresh"));
        } catch (error) {
          console.error(error);
        } finally {
          setDeletingAll(false);
        }
      },
    });
  };

  const save_name = async () => {
    const name = name_value.trim();
    if (!name) {
      setNameError(t("Modal_Edit_Name_Required"));
      return;
    }
    setNameError("");
    setSaving(true);
    try {
      const response = await fetch("/api/comment-username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: name }),
      });
      const data = (await response.json().catch(() => null)) as { display_name?: string } | null;
      if (!response.ok) {
        setNameError(t("Modal_Edit_Name_Error"));
        return;
      }
      set_profile({ display_name: data?.display_name ?? name });
      set_name_edit_open(false);
      (window as unknown as { notify?: (message: string, type?: string) => void }).notify?.(
        t("Modal_Edit_Name_Saved"),
        "success",
      );
    } catch (error) {
      console.error(error);
      setNameError(t("Modal_Edit_Name_Error"));
    } finally {
      setSaving(false);
    }
  };

  const select_avatar = async (avatar_url: string) => {
    if (avatar_busy) return;
    setAvatarError("");
    setSelectingAvatar(avatar_url);
    try {
      const response = await fetch("/api/comment-avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url }),
      });
      const data = (await response.json().catch(() => null)) as { avatar_url?: string } | null;
      if (!response.ok) {
        setAvatarError(t("Modal_Avatar_Upload_Error"));
        return;
      }
      set_profile({ avatar_url: data?.avatar_url ?? avatar_url });
    } catch (error) {
      console.error(error);
      setAvatarError(t("Modal_Avatar_Upload_Error"));
    } finally {
      setSelectingAvatar(null);
    }
  };

  const upload_avatar = async (file: File | undefined) => {
    if (!file || avatar_busy) return;
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError(t("Modal_Avatar_Too_Large"));
      return;
    }
    setAvatarError("");
    setUploading(true);
    const form = new FormData();
    form.append("avatar_file", file);
    try {
      const response = await fetch("/api/comment-avatar/upload", { method: "POST", body: form });
      const data = (await response.json().catch(() => null)) as { avatar_url?: string } | null;
      if (!response.ok || !data?.avatar_url) {
        setAvatarError(t("Modal_Avatar_Upload_Error"));
        return;
      }
      set_profile({ avatar_url: data.avatar_url });
    } catch (error) {
      console.error(error);
      setAvatarError(t("Modal_Avatar_Upload_Error"));
    } finally {
      setUploading(false);
    }
  };

  const remove_avatar = async () => {
    if (avatar_busy) return;
    setAvatarError("");
    setRemoving(true);
    try {
      const response = await fetch("/api/comment-avatar", { method: "DELETE" });
      if (!response.ok) {
        setAvatarError(t("Modal_Avatar_Upload_Error"));
        return;
      }
      set_profile({ avatar_url: null });
    } catch (error) {
      console.error(error);
      setAvatarError(t("Modal_Avatar_Upload_Error"));
    } finally {
      setRemoving(false);
    }
  };

  const preview_avatar = profile.avatar_url || DEFAULT_AVATAR;

  return (
    <div
      id="nameEditModal"
      className={open ? "name-edit-modal is-open" : "name-edit-modal"}
      aria-hidden={open ? "false" : "true"}
    >
      <div className="name-edit-modal__backdrop" data-name-edit-close onClick={close} />
      <div
        className="name-edit-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nameEditModalTitle"
      >
        <div className="name-edit-modal__header">
          <h3 id="nameEditModalTitle">{t("Modal_Edit_Profile_Title")}</h3>
          <button
            type="button"
            className="name-edit-modal__close"
            data-name-edit-close
            aria-label="Close"
            onClick={close}
          >
            <ion-icon name="close-outline" />
          </button>
        </div>
        <div className="name-edit-modal__body">
          <div className="name-edit-modal__section">
            <p className="name-edit-modal__section-title">{t("Modal_Avatar_Label")}</p>
            <div className="avatar-editor">
              <img
                id="avatarPreview"
                className="avatar-editor__preview"
                src={preview_avatar}
                alt={t("Modal_Avatar_Label")}
              />
              <div className="avatar-editor__actions">
                <label
                  id="avatarUploadBtn"
                  className={`name-edit-modal__btn name-edit-modal__btn--secondary${uploading ? " is-loading" : ""}`}
                  data-loading-text="Uploading..."
                  aria-busy={uploading ? "true" : "false"}
                  aria-disabled={avatar_busy ? "true" : "false"}
                >
                  <span className="btn-label">{t("Modal_Avatar_Upload")}</span>
                  <input
                    ref={avatar_upload_ref}
                    type="file"
                    id="avatarUploadInput"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    disabled={avatar_busy}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      void upload_avatar(file);
                      event.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  className={`name-edit-modal__btn name-edit-modal__btn--secondary${removing ? " is-loading" : ""}`}
                  id="avatarRemoveBtn"
                  data-loading-text="Removing..."
                  disabled={avatar_busy}
                  aria-busy={removing ? "true" : "false"}
                  onClick={() => { void remove_avatar(); }}
                >
                  <span className="btn-label">{t("Modal_Avatar_Remove")}</span>
                </button>
              </div>
            </div>
            <p className="name-edit-modal__hint" id="avatarEditHint" />
            <div className="avatar-presets" id="avatarPresets">
              {PRESET_AVATARS.map((avatar_url) => (
                <button
                  key={avatar_url}
                  type="button"
                  className={[
                    "avatar-presets__item",
                    preview_avatar === avatar_url ? "is-selected" : "",
                    selecting_avatar === avatar_url ? "is-loading" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-avatar-url={avatar_url}
                  aria-label={t("Modal_Avatar_Label")}
                  aria-busy={selecting_avatar === avatar_url ? "true" : "false"}
                  disabled={avatar_busy}
                  onClick={() => { void select_avatar(avatar_url); }}
                >
                  <img src={avatar_url} alt={t("Modal_Avatar_Label")} />
                </button>
              ))}
            </div>
            <p className="name-edit-modal__error" id="avatarError" hidden={!avatar_error}>
              {avatar_error}
            </p>
          </div>

          <div className="name-edit-modal__section">
            <p className="name-edit-modal__section-title">{t("Modal_Edit_Name_Title")}</p>
            <div className="name-edit-row">
              <input
                type="text"
                id="nameEditInput"
                maxLength={30}
                placeholder={t("Modal_Edit_Name_Placeholder")}
                autoComplete="off"
                value={name_value}
                onChange={(event) => setNameValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void save_name();
                  }
                }}
              />
              <button
                type="button"
                className="name-edit-modal__btn name-edit-modal__btn--save"
                id="nameEditSaveBtn"
                data-loading-text=""
                disabled={saving}
                onClick={() => { void save_name(); }}
              >
                <span className="btn-label">{t("Modal_Edit_Name_Save")}</span>
              </button>
            </div>
            <p className="name-edit-modal__hint" id="nameEditHint" />
            <p className="name-edit-modal__error" id="nameEditError" hidden={!name_error}>
              {name_error}
            </p>
          </div>

          <div className="name-edit-modal__section name-edit-modal__section--danger">
            <p className="name-edit-modal__section-title">{t("Modal_Danger_Zone")}</p>
            <button
              type="button"
              className={`name-edit-modal__btn name-edit-modal__btn--danger${deleting_all ? " is-loading" : ""}`}
              id="deleteAllCommentsBtn"
              data-loading-text="Deleting..."
              aria-busy={deleting_all ? "true" : "false"}
              aria-label={t("Modal_Delete_All_Comments")}
              disabled={deleting_all}
              onClick={delete_all_comments}
            >
              {deleting_all ? null : (
                <span className="btn-label">{t("Modal_Delete_All_Comments")}</span>
              )}
            </button>
          </div>
        </div>
        <div className="name-edit-modal__footer">
          <button
            type="button"
            className="name-edit-modal__btn name-edit-modal__btn--cancel"
            data-name-edit-close
            onClick={close}
          >
            {t("Modal_Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ConfirmModalOptions {
  title?: string;
  message?: string;
  confirmText?: string;
  onConfirm?: () => void | Promise<void>;
}

export function ConfirmModal() {
  const handlerRef = useRef<(() => void | Promise<void>) | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Confirm");
  const [message, setMessage] = useState("Are you sure?");
  const [confirmText, setConfirmText] = useState("Confirm");
  const [loading, setLoading] = useState(false);

  const close = useCallback(() => {
    if (loading) return;
    setOpen(false);
    handlerRef.current = null;
  }, [loading]);

  useEffect(() => {
    window.openConfirmModal = (options = {}) => {
      setTitle(options.title || "Confirm");
      setMessage(options.message || "Are you sure?");
      setConfirmText(options.confirmText || "Confirm");
      setLoading(false);
      handlerRef.current = typeof options.onConfirm === "function" ? options.onConfirm : null;
      setOpen(true);
    };
    window.closeConfirmModal = () => {
      setOpen(false);
      setLoading(false);
      handlerRef.current = null;
    };
    window.toggleChatbox = () => {
      const chatbox = document.getElementById("chatboxModal");
      if (chatbox) {
        chatbox.style.display = chatbox.style.display === "none" ? "block" : "none";
      }
    };
    window.toggleChatMute = () => {
    };
    window.toggleChatMaximize = () => {
    };
    window.toggleChatOptions = () => {
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("confirm-modal-open", open);
    return () => document.body.classList.remove("confirm-modal-open");
  }, [open]);

  const confirm = useCallback(async () => {
    const handler = handlerRef.current;
    if (!handler) {
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      await handler();
    } finally {
      setLoading(false);
      setOpen(false);
      handlerRef.current = null;
    }
  }, []);

  return (
    <div
      id="confirmModal"
      className={open ? "confirm-modal is-open" : "confirm-modal"}
      aria-hidden={open ? "false" : "true"}
    >
      <div className="confirm-modal__backdrop" data-confirm-close onClick={close} />
      <div
        className="confirm-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmModalTitle"
      >
        <div className="confirm-modal__header">
          <h3 id="confirmModalTitle">{title}</h3>
          <button
            type="button"
            className="confirm-modal__close"
            data-confirm-close
            aria-label="Close"
            onClick={close}
          >
            <ion-icon name="close-outline" />
          </button>
        </div>
        <div className="confirm-modal__body" id="confirmModalBody">
          {message}
        </div>
        <div className="confirm-modal__footer">
          <button
            type="button"
            className="confirm-modal__btn confirm-modal__btn--cancel"
            data-confirm-close
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              loading
                ? "confirm-modal__btn confirm-modal__btn--confirm is-loading"
                : "confirm-modal__btn confirm-modal__btn--confirm"
            }
            id="confirmModalConfirmBtn"
            aria-busy={loading ? "true" : undefined}
            disabled={loading}
            onClick={confirm}
          >
            {loading ? "" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Chatbox({ t }: { t: Translate }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const optionsPanelRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const clearChatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (modalRef.current) {
      // Initialize chatbox modal
    }
  }, []);

  return (
    <div className="chatbox-container">
      <Clickable as="div" className="chatbox-icon" onAction={(e) => { e.preventDefault(); (window as any).toggleChatbox?.(); }}>
        <button
          type="button"
          className="chatbox-launch-btn"
          aria-label={t("chat_icon_alt")}
        >
          <ion-icon
            className="chatbox-launch-icon"
            name="chatbubbles-outline"
            aria-hidden="true"
          />
        </button>
      </Clickable>
      <div ref={modalRef} id="chatboxModal" className="chatbox-modal">
        <TripleLoading />
        <div ref={headerRef} className="chatbox-header">
          <div className="chatbox-header-meta">
            <span className="chatbox-avatar" aria-hidden="true">
              <img
                src={PROFILE_IMAGE}
                alt=""
                className="chatbox-avatar__img"
                loading="lazy"
                decoding="async"
              />
            </span>
            <div className="chatbox-header-text">
              <span className="chatbox-title">{t("chat_title")}</span>
              <span className="chatbox-status">
                <span className="chatbox-status-dot" aria-hidden="true" />
                {t("chat_status_online")}
              </span>
            </div>
          </div>
          <div className="chatbox-header-actions">
            <Clickable
              className="chatbox-mute-toggle"
              id="chatMuteToggle"
              type="button"
              onAction={(e) => { e.preventDefault(); (window as any).toggleChatMute?.(); }}
              aria-label={t("chat_mute_aria")}
              aria-pressed="false"
            >
              <ion-icon name="volume-high-outline" />
            </Clickable>
            <Clickable
              className="chatbox-maximize-toggle"
              id="chatMaximizeToggle"
              type="button"
              onAction={(e) => { e.preventDefault(); (window as any).toggleChatMaximize?.(); }}
              aria-label={t("chat_maximize_aria")}
              aria-pressed="false"
            >
              <ion-icon name="expand-outline" />
            </Clickable>
            <Clickable
              className="chatbox-close"
              type="button"
              onAction={(e) => { e.preventDefault(); (window as any).toggleChatbox?.(); }}
              aria-label={t("chat_close_aria")}
            >
              ×
            </Clickable>
          </div>
        </div>
        <div ref={bodyRef} className="chatbox-body">
          <div className="chatbox-help-card">
            <p className="chatbox-help">{t("chat_help_message")}</p>
          </div>
          <div id="chatMessages" className="chat-messages" />
          <div id="chatOptionsPanel" className="chat-options-panel">
            <Clickable
              id="chatOptionsToggle"
              className="chat-options-toggle"
              type="button"
              code="toggleChatOptions()"
              aria-controls="chatOptions"
              aria-expanded="true"
            >
              <span className="chat-options-toggle__label">{t("chat_quick_questions")}</span>
              <span id="chatOptionsCount" className="chat-options-toggle__count">
                0
              </span>
              <ion-icon className="chat-options-toggle__icon" name="chevron-down-outline" />
            </Clickable>
            <div className="chat-options grid" id="chatOptions" />
          </div>
        </div>
        <div className="chatbox-footer">
          <div className="chatbox-composer">
            <div className="chatbox-composer-input">
              <Clickable
                as="input"
                id="chatInput"
                className="chatbox-input"
                type="text"
                placeholder={t("chat_input_placeholder")}
                event="keydown"
                code="handleChatInputKeydown(event)"
                autoComplete="off"
              />
              <button
                type="button"
                className="chatbox-mic-btn"
                id="chatMicToggle"
                aria-label={t("chat_mic_aria")}
                aria-pressed="false"
              >
                <ion-icon name="mic-outline" />
              </button>
              <button
                type="button"
                className="chatbox-emoji-btn"
                id="chatEmojiToggle"
                aria-label={t("Modal_Insert_Emoji")}
                aria-expanded="false"
              >
                <ion-icon name="happy-outline" />
              </button>
              <div className="chatbox-emoji-picker" id="chatEmojiPicker" hidden>
                {["😀", "😂", "😍", "😎", "🥹", "🔥", "✨", "👏", "❤️", "👍", "🙏", "🎉"].map(
                  (emoji) => (
                    <Clickable
                      key={emoji}
                      type="button"
                      code={`insertChatEmoji(${JSON.stringify(emoji)})`}
                    >
                      {emoji}
                    </Clickable>
                  ),
                )}
              </div>
            </div>
            <Clickable
              id="sendChat"
              className="chatbox-send"
              type="button"
              code="sendMessage()"
              aria-busy="false"
            >
              <ion-icon name="paper-plane-outline" aria-hidden="true" />
              <span>{t("chat_send_button")}</span>
              <span className="chatbox-send__loader" aria-hidden="true">
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
              </span>
            </Clickable>
            <Clickable
              id="stopChat"
              className="chatbox-stop"
              type="button"
              code="stopChatResponse()"
              aria-label="Stop response"
              hidden
            >
              <ion-icon name="stop-circle-outline" aria-hidden="true" />
              <span>Stop</span>
            </Clickable>
          </div>
          <Clickable
            id="clearChat"
            code="clearChat()"
            style={{ display: "none" }}
            suppressHydrationWarning
          >
            {t("chat_clear_button")}
          </Clickable>
        </div>
      </div>
    </div>
  );
}

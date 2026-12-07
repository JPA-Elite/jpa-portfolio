"use client";

import { create } from "zustand";

export type GallerySlide = {
  src: string;
  title: string;
  description: string;
};

export type StoryMeta = {
  title: string;
  description: string;
  stack: string[];
  demo_url: string;
  repo_url: string;
};

export type ImageOverlayState = {
  open: boolean;
  src: string;
  title: string;
  description: string;
  enable_comments: boolean;
  selected_id: string;
  gallery: GallerySlide[];
  gallery_index: number;
  story: StoryMeta | null;
  caption_overlay: boolean;
};

export type ConfirmOverlayOptions = {
  title?: string;
  message?: string;
  confirmText?: string;
  onConfirm?: () => void | Promise<void>;
};

export type ConfirmOverlayState = {
  open: boolean;
  title: string;
  message: string;
  confirm_text: string;
  on_confirm: (() => void | Promise<void>) | null;
  loading: boolean;
};

export const CLOSED_IMAGE_OVERLAY: ImageOverlayState = {
  open: false,
  src: "",
  title: "",
  description: "",
  enable_comments: false,
  selected_id: "",
  gallery: [],
  gallery_index: 0,
  story: null,
  caption_overlay: false,
};

const CLOSED_CONFIRM_OVERLAY: ConfirmOverlayState = {
  open: false,
  title: "Confirm",
  message: "Are you sure?",
  confirm_text: "Confirm",
  on_confirm: null,
  loading: false,
};

interface SiteOverlaysState {
  image: ImageOverlayState;
  confirm: ConfirmOverlayState;
  name_edit_open: boolean;
  comments_version: number;
  set_image: (patch: Partial<ImageOverlayState>) => void;
  close_image: () => void;
  open_confirm: (options?: ConfirmOverlayOptions) => void;
  close_confirm: () => void;
  set_confirm_loading: (loading: boolean) => void;
  set_name_edit_open: (open: boolean) => void;
  refresh_comments: () => void;
}

export const use_site_overlays = create<SiteOverlaysState>((set, get) => ({
  image: { ...CLOSED_IMAGE_OVERLAY },
  confirm: { ...CLOSED_CONFIRM_OVERLAY },
  name_edit_open: false,
  comments_version: 0,
  set_image: (patch) =>
    set((state) => ({ image: { ...state.image, ...patch } })),
  close_image: () => set({ image: { ...CLOSED_IMAGE_OVERLAY } }),
  open_confirm: (options = {}) =>
    set({
      confirm: {
        open: true,
        title: options.title || "Confirm",
        message: options.message || "Are you sure?",
        confirm_text: options.confirmText || "Confirm",
        on_confirm: typeof options.onConfirm === "function" ? options.onConfirm : null,
        loading: false,
      },
    }),
  close_confirm: () => set({ confirm: { ...CLOSED_CONFIRM_OVERLAY } }),
  set_confirm_loading: (loading) =>
    set((state) => ({ confirm: { ...state.confirm, loading } })),
  set_name_edit_open: (name_edit_open) => {
    if (get().name_edit_open === name_edit_open) {
      return;
    }
    set({ name_edit_open });
  },
  refresh_comments: () => set((state) => ({ comments_version: state.comments_version + 1 })),
}));

"use client";

import { create } from "zustand";

export type AdminTheme = "light" | "dark";

const THEME_STORAGE_KEY = "admin.theme";
const SIDEBAR_STORAGE_KEY = "admin.sidebar.collapsed";

interface AdminUiState {
  avatar: string;
  theme: AdminTheme;
  hydrated: boolean;
  collapsed: boolean;
  mobile_open: boolean;
  is_mobile: boolean;
  pending_path: string | null;
  set_avatar: (avatar: string) => void;
  hydrate: (is_mobile: boolean) => void;
  toggle_theme: () => void;
  toggle_sidebar: () => void;
  close_mobile_sidebar: () => void;
  apply_viewport: (is_mobile: boolean) => void;
  set_pending_path: (path: string | null) => void;
}

function read_storage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write_storage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export const use_admin_ui = create<AdminUiState>((set, get) => ({
  avatar: "",
  theme: "light",
  hydrated: false,
  collapsed: false,
  mobile_open: false,
  is_mobile: false,
  pending_path: null,
  set_avatar: (avatar) => set({ avatar }),
  hydrate: (is_mobile) => {
    const stored_theme = read_storage(THEME_STORAGE_KEY);
    const prefers_dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const theme: AdminTheme =
      stored_theme === "dark" || stored_theme === "light"
        ? stored_theme
        : prefers_dark
          ? "dark"
          : "light";
    const collapsed = read_storage(SIDEBAR_STORAGE_KEY) === "true";
    set({ theme, collapsed, is_mobile, mobile_open: false, hydrated: true });
  },
  toggle_theme: () => {
    const theme: AdminTheme = get().theme === "dark" ? "light" : "dark";
    write_storage(THEME_STORAGE_KEY, theme);
    set({ theme });
  },
  toggle_sidebar: () => {
    if (get().is_mobile) {
      set((state) => ({ mobile_open: !state.mobile_open }));
      return;
    }
    const collapsed = !get().collapsed;
    write_storage(SIDEBAR_STORAGE_KEY, String(collapsed));
    set({ collapsed });
  },
  close_mobile_sidebar: () => set({ mobile_open: false }),
  apply_viewport: (is_mobile) =>
    set((state) =>
      state.is_mobile === is_mobile
        ? {}
        : { is_mobile, mobile_open: is_mobile ? false : state.mobile_open },
    ),
  set_pending_path: (pending_path) => set({ pending_path }),
}));

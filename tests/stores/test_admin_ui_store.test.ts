import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { use_admin_ui } from "@/stores/admin-ui";

const INITIAL = {
  avatar: "",
  theme: "light" as const,
  hydrated: false,
  collapsed: false,
  mobile_open: false,
  is_mobile: false,
  pending_path: null,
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

function stub_window(entries: Record<string, string> = {}, prefers_dark = false) {
  const localStorage = create_local_storage(entries);
  vi.stubGlobal("window", {
    localStorage,
    matchMedia: () => ({ matches: prefers_dark }),
  });
  return localStorage;
}

describe("use_admin_ui", () => {
  beforeEach(() => {
    use_admin_ui.setState(INITIAL);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hydrates the stored theme and collapsed sidebar", () => {
    stub_window({ "admin.theme": "dark", "admin.sidebar.collapsed": "true" });

    use_admin_ui.getState().hydrate(false);

    const state = use_admin_ui.getState();
    expect(state.theme).toBe("dark");
    expect(state.collapsed).toBe(true);
    expect(state.hydrated).toBe(true);
    expect(state.mobile_open).toBe(false);
  });

  it("falls back to the system theme when nothing is stored", () => {
    stub_window({}, true);

    use_admin_ui.getState().hydrate(false);

    expect(use_admin_ui.getState().theme).toBe("dark");
  });

  it("toggles and persists the theme", () => {
    const localStorage = stub_window();

    use_admin_ui.getState().toggle_theme();
    expect(use_admin_ui.getState().theme).toBe("dark");
    expect(localStorage.getItem("admin.theme")).toBe("dark");

    use_admin_ui.getState().toggle_theme();
    expect(use_admin_ui.getState().theme).toBe("light");
    expect(localStorage.getItem("admin.theme")).toBe("light");
  });

  it("collapses the desktop sidebar and persists the value", () => {
    const localStorage = stub_window();

    use_admin_ui.getState().toggle_sidebar();
    expect(use_admin_ui.getState().collapsed).toBe(true);
    expect(localStorage.getItem("admin.sidebar.collapsed")).toBe("true");

    use_admin_ui.getState().toggle_sidebar();
    expect(use_admin_ui.getState().collapsed).toBe(false);
    expect(localStorage.getItem("admin.sidebar.collapsed")).toBe("false");
  });

  it("toggles the mobile menu without touching the desktop preference", () => {
    const localStorage = stub_window();
    use_admin_ui.setState({ is_mobile: true });

    use_admin_ui.getState().toggle_sidebar();

    expect(use_admin_ui.getState().mobile_open).toBe(true);
    expect(use_admin_ui.getState().collapsed).toBe(false);
    expect(localStorage.getItem("admin.sidebar.collapsed")).toBeNull();
  });

  it("closes the mobile menu when the viewport becomes mobile", () => {
    stub_window();
    use_admin_ui.setState({ mobile_open: true });

    use_admin_ui.getState().apply_viewport(true);

    expect(use_admin_ui.getState().is_mobile).toBe(true);
    expect(use_admin_ui.getState().mobile_open).toBe(false);
  });

  it("keeps the mobile menu state when the viewport stays desktop", () => {
    stub_window();
    use_admin_ui.setState({ mobile_open: true, is_mobile: true });

    use_admin_ui.getState().apply_viewport(false);

    expect(use_admin_ui.getState().is_mobile).toBe(false);
    expect(use_admin_ui.getState().mobile_open).toBe(true);
  });

  it("stores the pending navigation path and avatar", () => {
    use_admin_ui.getState().set_pending_path("/admin/gallery");
    use_admin_ui.getState().set_avatar("/static/img/avatar.png");

    expect(use_admin_ui.getState().pending_path).toBe("/admin/gallery");
    expect(use_admin_ui.getState().avatar).toBe("/static/img/avatar.png");

    use_admin_ui.getState().set_pending_path(null);
    expect(use_admin_ui.getState().pending_path).toBeNull();
  });
});

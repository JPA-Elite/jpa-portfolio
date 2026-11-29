export type SiteTheme = "light" | "dark";

const STORAGE_KEY = "theme";

let current_theme: SiteTheme = "light";
const listeners = new Set<() => void>();

export function subscribe_theme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function get_theme(): SiteTheme {
  return current_theme;
}

export function get_server_theme(): SiteTheme {
  return "light";
}

function apply_to_document(theme: SiteTheme): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);

  if (theme === "dark") {
    root.style.setProperty("--bg-opacity", "0.1");
    root.style.setProperty("--bg-color", "rgba(0, 0, 0, 0.95)");
    return;
  }

  root.style.setProperty("--bg-opacity", "0.2");
  root.style.setProperty("--bg-color", "rgba(128, 128, 128, 1)");
  const background = (window as unknown as { backgroundImageUrl?: string }).backgroundImageUrl;
  if (background) {
    root.style.setProperty("--bg-image", `url('${background}')`);
  }
}

function set_theme(theme: SiteTheme, persist: boolean): void {
  current_theme = theme;
  apply_to_document(theme);
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      return;
    }
  }
  for (const listener of listeners) listener();
}

export function init_theme(): void {
  const force_light =
    (window as unknown as { isForceLightMode?: string }).isForceLightMode === "True";
  let saved: SiteTheme = "light";
  try {
    saved = window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    saved = "light";
  }
  set_theme(force_light ? "light" : saved, false);
}

export function toggle_theme(): void {
  set_theme(current_theme === "light" ? "dark" : "light", true);
}

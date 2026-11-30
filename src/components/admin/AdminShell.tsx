"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { useAdminAvatar } from "@/components/admin/AdminAvatarContext";

const PRIMARY_ITEMS: Array<[string, string, string]> = [
  ["/admin/dashboard", "Dashboard", "bi-speedometer"],
  ["/admin/login-attempts", "Login Attempts", "bi-shield-lock"],
  ["/admin/booking-requests", "Booking Requests", "bi-calendar-check"],
];

const MAINTENANCE_ITEMS: Array<[string, string, string]> = [
  ["/admin/music", "Music", "bi-music-note"],
  ["/admin/gallery", "Gallery", "bi-image"],
  ["/admin/video", "Video", "bi-camera-video"],
  ["/admin/key-projects", "Key Projects", "bi-kanban"],
  ["/admin/company-roadmaps", "Company Roadmaps", "bi-diagram-3"],
  ["/admin/built-apps", "Built Apps", "bi-grid"],
];

const SETTINGS_ITEMS: Array<[string, string, string]> = [
  ["/admin/settings", "Settings", "bi-gear"],
];

const THEME_STORAGE_KEY = "admin.theme";
const SIDEBAR_STORAGE_KEY = "admin.sidebar.collapsed";
const MOBILE_BREAKPOINT = 992;

interface TooltipState {
  text: string;
  top: number;
  left: number;
}

type Theme = "light" | "dark";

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

function normalize_path(value: string): string {
  const [path] = value.split(/[?#]/);
  const trimmed = path.replace(/\/+$/, "");
  return trimmed || "/";
}

export function AdminShell({
  username,
  avatar,
  children,
}: {
  username: string;
  avatar: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [pending_path, set_pending_path] = useState<string | null>(null);
  const active_path = normalize_path(pending_path ?? pathname);
  const sidebarRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState<Theme>("light");
  const [theme_ready, set_theme_ready] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const { avatar: avatarSrc, setAvatar: setAvatarSrc } = useAdminAvatar();

  const sync_from_body = useCallback(() => {
    const body = document.body;
    setCollapsed(body.classList.contains("sidebar-collapse"));
    setMobileOpen(body.classList.contains("sidebar-open") && !body.classList.contains("sidebar-collapse"));
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
  }, []);

  

  useEffect(() => {
    const handleProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.profile_image) setAvatarSrc(detail.profile_image);
    };
    window.addEventListener("admin:profile-image-updated", handleProfileUpdate);
    return () => window.removeEventListener("admin:profile-image-updated", handleProfileUpdate);
  }, []);

  useEffect(() => {
    const storedTheme = read_storage(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    setTheme(storedTheme === "dark" || storedTheme === "light" ? storedTheme : prefersDark ? "dark" : "light");
    set_theme_ready(true);

    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    const storedCollapsed = read_storage(SIDEBAR_STORAGE_KEY) === "true";
    const body = document.body;
    if (mobile) {
      body.classList.remove("sidebar-open");
      body.classList.add("sidebar-collapse");
    } else {
      body.classList.toggle("sidebar-collapse", storedCollapsed);
      body.classList.toggle("sidebar-open", !storedCollapsed);
    }
    sync_from_body();

    const observer = new MutationObserver(sync_from_body);
    observer.observe(body, { attributes: true, attributeFilter: ["class"] });

    const onResize = () => {
      const nextMobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(nextMobile);
      if (nextMobile) {
        body.classList.remove("sidebar-open");
        body.classList.add("sidebar-collapse");
      }
      sync_from_body();
    };
    window.addEventListener("resize", onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [sync_from_body]);

  useEffect(() => {
    set_pending_path(null);
    document
      .querySelectorAll("#navigation .nav-item.menu-open")
      .forEach((item) => item.classList.remove("menu-open"));
  }, [pathname]);

  useEffect(() => {
    if (!pending_path) return;
    const timer = window.setTimeout(() => set_pending_path(null), 8000);
    return () => window.clearTimeout(timer);
  }, [pending_path]);

  useEffect(() => {
    if (!theme_ready) return;
    document.documentElement.setAttribute("data-bs-theme", theme);
    sidebarRef.current?.setAttribute("data-bs-theme", theme);
  }, [theme, theme_ready]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      write_storage(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const apply_sidebar_state = useCallback((nextCollapsed: boolean) => {
    const body = document.body;
    if (window.innerWidth < MOBILE_BREAKPOINT) {
      body.classList.toggle("sidebar-open", !nextCollapsed);
      body.classList.toggle("sidebar-collapse", nextCollapsed);
      return;
    }
    body.classList.toggle("sidebar-collapse", nextCollapsed);
    body.classList.toggle("sidebar-open", !nextCollapsed);
    write_storage(SIDEBAR_STORAGE_KEY, String(nextCollapsed));
  }, []);

  const toggle_sidebar = useCallback(() => {
    const nextCollapsed = !document.body.classList.contains("sidebar-collapse");
    apply_sidebar_state(nextCollapsed);
    sync_from_body();
  }, [apply_sidebar_state, sync_from_body]);

  const close_mobile_sidebar = useCallback(() => {
    if (window.innerWidth >= MOBILE_BREAKPOINT) return;
    window.setTimeout(() => {
      document.body.classList.remove("sidebar-open");
      document.body.classList.add("sidebar-collapse");
      sync_from_body();
    }, 0);
  }, [sync_from_body]);

  const show_tooltip = useCallback(
    (element: HTMLElement, text?: string) => {
      if (!text) return;
      if (window.innerWidth >= MOBILE_BREAKPOINT) return;
      const rect = element.getBoundingClientRect();
      setTooltip({
        text,
        top: rect.top + rect.height / 2,
        left: rect.right + 12,
      });
    },
    []
  );

  const hide_tooltip = useCallback(() => setTooltip(null), []);

  const collapse_label = isMobile
    ? mobileOpen
      ? "Close Menu"
      : "Open Menu"
    : collapsed
      ? "Expand Sidebar"
      : "Collapse Sidebar";
  const collapse_icon = isMobile
    ? mobileOpen
      ? "bi-x-lg"
      : "bi-list"
    : collapsed
      ? "bi-layout-sidebar"
      : "bi-layout-sidebar-inset";

  return (
    <>
      <nav className="app-header navbar navbar-expand bg-body sticky-top">
        <div className="container-fluid">
          <ul className="navbar-nav">
            <li className="nav-item">
              <a
                className="nav-link"
                data-lte-toggle="sidebar"
                href="#"
                role="button"
                onClickCapture={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  toggle_sidebar();
                }}
              >
                <i className="bi bi-list" />
              </a>
            </li>
            <li className="nav-item d-none d-md-block">
              <AdminNavLink href="/admin/dashboard" className="nav-link">
                Home
              </AdminNavLink>
            </li>
          </ul>
          <ul className="navbar-nav ms-auto">
            <li className="nav-item d-flex align-items-center px-2">
              <label className="theme-switch mb-0" htmlFor="adminThemeToggle">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="adminThemeToggle"
                  checked={theme === "dark"}
                  onChange={toggleTheme}
                />
              </label>
            </li>
            <li className="nav-item dropdown user-menu">
              <a href="#" className="nav-link dropdown-toggle" data-bs-toggle="dropdown">
                <img src={avatarSrc} className="user-image rounded-circle" alt="User Image" />
              </a>
              <ul className="dropdown-menu dropdown-menu-lg dropdown-menu-end">
                <li className="user-header text-bg-primary">
                  <img src={avatarSrc} className="rounded-circle" alt="User Image" />
                  <p>
                    {username}
                    <small>Administrator</small>
                  </p>
                </li>
                <li className="user-footer">
                  <AdminNavLink href="/admin/settings" className="btn btn-default btn-flat">
                    Settings
                  </AdminNavLink>
                  <a href="/admin/logout" className="btn btn-default btn-flat float-end">
                    Sign out
                  </a>
                </li>
              </ul>
            </li>
          </ul>
        </div>
      </nav>

      <aside
        ref={sidebarRef}
        id="adminSidebar"
        className="app-sidebar bg-body-secondary"
        data-bs-theme={theme_ready ? theme : undefined}
        onMouseOver={(event) => {
          const link = (event.target as HTMLElement).closest<HTMLElement>("[data-sidebar-tooltip]");
          if (link) show_tooltip(link, link.dataset.sidebarTooltip);
        }}
        onMouseOut={hide_tooltip}
        onFocus={(event) => {
          const link = (event.target as HTMLElement).closest<HTMLElement>("[data-sidebar-tooltip]");
          if (link) show_tooltip(link, link.dataset.sidebarTooltip);
        }}
        onBlur={hide_tooltip}
      >
        <div className="sidebar-brand">
          <AdminNavLink href="/admin/dashboard" className="brand-link">
            <img
              src="/static/admin/assets/img/AdminLTELogo.png"
              alt="AdminLTE Logo"
              className="brand-image opacity-75"
            />
            <span className="brand-text fw-light">JPA ADMIN</span>
          </AdminNavLink>
        </div>
        <div className="sidebar-wrapper">
          <nav className="mt-2">
            <ul
              className="nav sidebar-menu flex-column"
              data-lte-toggle="treeview"
              role="navigation"
              aria-label="Main navigation"
              data-accordion="false"
              id="navigation"
              onClickCapture={close_mobile_sidebar}
            >
              {PRIMARY_ITEMS.map(([href, label, icon]) => (
                <li key={href} className="nav-item">
                  <AdminNavLink
                    href={href}
                    className={`nav-link ${active_path === normalize_path(href) ? "active" : ""}`}
                    tooltip={label}
                    onNavigate={set_pending_path}
                  >
                    <i className={`nav-icon bi ${icon}`} />
                    <p>{label}</p>
                  </AdminNavLink>
                </li>
              ))}
              <li className="nav-header">MAINTENANCE</li>
              {MAINTENANCE_ITEMS.map(([href, label, icon]) => (
                <li key={href} className="nav-item">
                  <AdminNavLink
                    href={href}
                    className={`nav-link ${active_path === normalize_path(href) ? "active" : ""}`}
                    tooltip={label}
                    onNavigate={set_pending_path}
                  >
                    <i className={`nav-icon bi ${icon}`} />
                    <p>{label}</p>
                  </AdminNavLink>
                </li>
              ))}
              <li className="nav-header">SETTINGS</li>
              {SETTINGS_ITEMS.map(([href, label, icon]) => (
                <li key={href} className="nav-item">
                  <AdminNavLink
                    href={href}
                    className={`nav-link ${active_path === normalize_path(href) ? "active" : ""}`}
                    tooltip={label}
                    onNavigate={set_pending_path}
                  >
                    <i className={`nav-icon bi ${icon}`} />
                    <p>{label}</p>
                  </AdminNavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="sidebar-collapse-wrap">
            <button
              id="sidebarCollapseButton"
              className="btn btn-sm w-100 sidebar-collapse-button"
              type="button"
              data-lte-toggle="sidebar"
              aria-label={collapse_label}
              onClickCapture={(event) => {
                event.preventDefault();
                event.stopPropagation();
                toggle_sidebar();
              }}
            >
              <i id="sidebarCollapseIcon" className={`bi ${collapse_icon}`} aria-hidden="true" />
              <span id="sidebarCollapseLabel">{collapse_label}</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <div id="adminPageRoot">
          {children}
        </div>
      </main>

      <footer className="app-footer">
        <strong>
          Copyright &copy; 2025&nbsp;
          <AdminNavLink href="/admin/dashboard" className="text-decoration-none">
            JPA-Admin
          </AdminNavLink>
          .
        </strong>
        All rights reserved.
      </footer>

      <div
        id="adminMiniSidebarTooltip"
        role="tooltip"
        data-bs-theme={theme_ready ? theme : undefined}
        style={{
          position: "fixed",
          zIndex: 100000,
          transform: "translateY(-50%)",
          display: tooltip ? "block" : "none",
          top: tooltip ? tooltip.top : 0,
          left: tooltip ? tooltip.left : 0,
        }}
      >
        {tooltip?.text ?? ""}
      </div>
    </>
  );
}

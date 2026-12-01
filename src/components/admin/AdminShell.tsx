"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { use_admin_ui } from "@/stores/admin-ui";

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

const MOBILE_BREAKPOINT = 992;

interface TooltipState {
  text: string;
  top: number;
  left: number;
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
  const pending_path = use_admin_ui((state) => state.pending_path);
  const theme = use_admin_ui((state) => state.theme);
  const hydrated = use_admin_ui((state) => state.hydrated);
  const collapsed = use_admin_ui((state) => state.collapsed);
  const mobile_open = use_admin_ui((state) => state.mobile_open);
  const is_mobile = use_admin_ui((state) => state.is_mobile);
  const avatar_src = use_admin_ui((state) => state.avatar) || avatar;
  const set_avatar = use_admin_ui((state) => state.set_avatar);
  const set_pending_path = use_admin_ui((state) => state.set_pending_path);
  const hydrate = use_admin_ui((state) => state.hydrate);
  const apply_viewport = use_admin_ui((state) => state.apply_viewport);
  const toggle_theme = use_admin_ui((state) => state.toggle_theme);
  const toggle_sidebar = use_admin_ui((state) => state.toggle_sidebar);
  const close_mobile_sidebar = use_admin_ui((state) => state.close_mobile_sidebar);
  const active_path = normalize_path(pending_path ?? pathname);
  const sidebarRef = useRef<HTMLElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    set_avatar(avatar);
  }, [avatar, set_avatar]);

  useEffect(() => {
    hydrate(window.innerWidth < MOBILE_BREAKPOINT);
    const onResize = () => apply_viewport(window.innerWidth < MOBILE_BREAKPOINT);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [hydrate, apply_viewport]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-bs-theme", theme);
    sidebarRef.current?.setAttribute("data-bs-theme", theme);
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const body = document.body;
    if (is_mobile) {
      body.classList.toggle("sidebar-open", mobile_open);
      body.classList.toggle("sidebar-collapse", !mobile_open);
      return;
    }
    body.classList.toggle("sidebar-open", !collapsed);
    body.classList.toggle("sidebar-collapse", collapsed);
  }, [hydrated, is_mobile, mobile_open, collapsed]);

  useEffect(() => {
    set_pending_path(null);
    close_mobile_sidebar();
    document
      .querySelectorAll("#navigation .nav-item.menu-open")
      .forEach((item) => item.classList.remove("menu-open"));
  }, [pathname, set_pending_path, close_mobile_sidebar]);

  useEffect(() => {
    if (!pending_path) return;
    const timer = window.setTimeout(() => set_pending_path(null), 8000);
    return () => window.clearTimeout(timer);
  }, [pending_path, set_pending_path]);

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
    [],
  );

  const hide_tooltip = useCallback(() => setTooltip(null), []);

  const collapse_label = is_mobile
    ? mobile_open
      ? "Close Menu"
      : "Open Menu"
    : collapsed
      ? "Expand Sidebar"
      : "Collapse Sidebar";
  const collapse_icon = is_mobile
    ? mobile_open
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
                  onChange={toggle_theme}
                />
              </label>
            </li>
            <li className="nav-item dropdown user-menu">
              <a href="#" className="nav-link dropdown-toggle" data-bs-toggle="dropdown">
                <img src={avatar_src} className="user-image rounded-circle" alt="User Image" />
              </a>
              <ul className="dropdown-menu dropdown-menu-lg dropdown-menu-end">
                <li className="user-header text-bg-primary">
                  <img src={avatar_src} className="rounded-circle" alt="User Image" />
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
        data-bs-theme={hydrated ? theme : undefined}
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
        data-bs-theme={hydrated ? theme : undefined}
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

import type { ReactNode } from "react";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { Clickable } from "@/components/site/Clickable";
import { FlashToasts } from "@/components/admin/FlashToasts";
import type { FlashMessage } from "@/security/flash";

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

export function AdminPage({
  page_key,
  pathname,
  title,
  username,
  avatar,
  messages,
  head,
  children,
}: {
  page_key: string;
  pathname: string;
  title: string;
  username: string;
  avatar: string;
  messages: FlashMessage[];
  head?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <title>{title}</title>
      <Clickable
        as="link"
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/@fontsource/source-sans-3@5.0.12/index.css"
        integrity="sha256-tXJfXfp6Ewt1ilPzLDtQnJV4hclT9XuaZUKyUvmyr+Q="
        crossOrigin="anonymous"
        media="print"
        event="load"
        code='this.media = "all"'
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/overlayscrollbars@2.11.0/styles/overlayscrollbars.min.css"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/bootstrap-icons.min.css"
        crossOrigin="anonymous"
      />
      <link rel="icon" type="image/png" href="/static/admin/assets/img/AdminLTELogo.png" />
      <PageStyles page_key={page_key} />
      {head}

      <div className="app-wrapper">
        <nav className="app-header navbar navbar-expand bg-body sticky-top">
          <div className="container-fluid">
            <ul className="navbar-nav">
              <li className="nav-item">
                <a className="nav-link" data-lte-toggle="sidebar" href="#" role="button">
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
                  />
                </label>
              </li>
              <li className="nav-item dropdown user-menu">
                <a href="#" className="nav-link dropdown-toggle" data-bs-toggle="dropdown">
                  <img src={avatar} className="user-image rounded-circle" alt="User Image" />
                </a>
                <ul className="dropdown-menu dropdown-menu-lg dropdown-menu-end">
                  <li className="user-header text-bg-primary">
                    <img src={avatar} className="rounded-circle" alt="User Image" />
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

        <aside id="adminSidebar" className="app-sidebar bg-body-secondary">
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
              >
                {PRIMARY_ITEMS.map(([href, label, icon]) => (
                  <li key={href} className="nav-item">
                    <AdminNavLink
                      href={href}
                      className={`nav-link ${pathname === href ? "active" : ""}`}
                      tooltip={label}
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
                      className={`nav-link ${pathname === href ? "active" : ""}`}
                      tooltip={label}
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
                      className={`nav-link ${pathname === href ? "active" : ""}`}
                      tooltip={label}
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
                aria-label="Collapse sidebar"
              >
                <i id="sidebarCollapseIcon" className="bi bi-layout-sidebar-inset" aria-hidden="true" />
                <span id="sidebarCollapseLabel">Collapse Sidebar</span>
              </button>
            </div>
          </div>
        </aside>

        <main className="app-main">
          <div id="adminPageRoot" key={pathname}>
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
          className="modal fade"
          id="deleteConfirmModal"
          tabIndex={-1}
          aria-labelledby="deleteConfirmModalLabel"
          aria-hidden="true"
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title" id="deleteConfirmModalLabel">
                  Delete Record
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  data-bs-dismiss="modal"
                  aria-label="Close"
                />
              </div>
              <div className="modal-body" id="deleteConfirmModalBody">
                Are you sure you want to delete this record?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Cancel
                </button>
                <button
                  type="button"
                  id="confirmDeleteBtn"
                  className="btn btn-danger"
                  data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Deleting...'
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>

        <FlashToasts messages={messages} />
      </div>

      <script
        src="https://cdn.jsdelivr.net/npm/overlayscrollbars@2.11.0/browser/overlayscrollbars.browser.es6.min.js"
        crossOrigin="anonymous"
      />
      <script
        src="https://cdn.jsdelivr.net/npm/@popperjs/core@2.11.8/dist/umd/popper.min.js"
        crossOrigin="anonymous"
      />
      <script
        src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.7/dist/js/bootstrap.min.js"
        crossOrigin="anonymous"
      />
      <PageScripts page_key={page_key} />
    </>
  );
}

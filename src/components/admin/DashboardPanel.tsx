"use client";

import { useCallback, useEffect, useRef } from "react";
import { create } from "zustand";
import { create_table_store } from "@/stores/table-store";
import { use_table_url } from "@/stores/use-table-url";

interface DeviceBreakdownEntry {
  label?: string;
  count?: number;
}

interface DashboardSummary {
  visitor_total_count?: number;
  bot_total_count?: number;
  total_music?: number;
  total_gallery?: number;
  total_video?: number;
  total_projects?: number;
  total_roadmaps?: number;
  device_breakdown?: DeviceBreakdownEntry[];
}

interface ActivityRecord {
  _id?: { $oid?: string } | string | null;
  timestamp?: string | number | null;
  user_id?: unknown;
  user?: unknown;
  method?: unknown;
  path?: unknown;
  action?: unknown;
  body?: unknown;
  status_code?: unknown;
}

interface VisitRecord {
  _id?: { $oid?: string } | string | null;
  occurred_at?: unknown;
  timestamp?: unknown;
  site?: unknown;
  page?: unknown;
  ip_address?: unknown;
  system?: unknown;
  device?: unknown;
  browser?: unknown;
  os?: unknown;
  city?: unknown;
  country?: unknown;
}

interface ActionResponse {
  ok?: boolean;
  message?: string;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20, 50];
const SEARCH_DEBOUNCE_MS = 300;
const DEVICE_CHART_COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];
const DEVICE_CHART_RADIUS = 82;
const DEVICE_CHART_CIRCUMFERENCE = 2 * Math.PI * DEVICE_CHART_RADIUS;
const SOCIAL_PAGE_PATHS = new Set(["/vlog", "/music", "/concern", "/donation", "/visitors"]);
const KNOWN_SITES = new Set(["professional", "social", "admin"]);

function formatTimestamp(date: Date = new Date(), timeZone?: string): string {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  };
  if (timeZone) options.timeZone = timeZone;
  return date.toLocaleString(undefined, options);
}

function formatVisitTimestamp(item: VisitRecord): string {
  if (item.occurred_at) {
    const occurred = new Date(String(item.occurred_at));
    if (!Number.isNaN(occurred.getTime())) return formatTimestamp(occurred, "Asia/Manila");
  }
  return item.timestamp ? String(item.timestamp) : "-";
}

function formatSiteLabel(item: VisitRecord): string {
  const site = String(item.site || "").trim().toLowerCase();
  if (KNOWN_SITES.has(site)) return site.charAt(0).toUpperCase() + site.slice(1);
  const page = String(item.page || "").trim().replace(/\/+$/, "") || "/";
  if (page === "/admin" || page.startsWith("/admin/")) return "Admin";
  if (SOCIAL_PAGE_PATHS.has(page)) return "Social";
  return "Professional";
}

function recordIdOf(record: { _id?: { $oid?: string } | string | null }): string {
  const raw = record._id;
  if (raw && typeof raw === "object") return raw.$oid || "";
  return raw || "";
}

function activityDetails(item: ActivityRecord): string {
  if (item.body) {
    try {
      return JSON.stringify(item.body);
    } catch {
      return String(item.body);
    }
  }
  if (item.status_code) return `Status: ${item.status_code}`;
  return "";
}

async function read_json<T>(response: Response): Promise<T | null> {
  return (await response.json().catch(() => null)) as T | null;
}

const use_activity_table = create_table_store<ActivityRecord>({
  endpoint: "/admin/api/recent-activity",
  per_page_param: "perPage",
  parse: (data, state) => {
    const payload = (data ?? {}) as { data?: ActivityRecord[]; total?: number };
    const total = Number(payload.total || 0);
    return {
      rows: Array.isArray(payload.data) ? payload.data : [],
      total_pages: Math.max(1, Math.ceil(total / state.per_page)),
      total,
    };
  },
});

const use_visits_table = create_table_store<VisitRecord>({
  endpoint: "/admin/api/visits-list",
  per_page_param: "perPage",
  parse: (data, state) => {
    const payload = (data ?? {}) as { data?: VisitRecord[]; total?: number };
    const total = Number(payload.total || 0);
    return {
      rows: Array.isArray(payload.data) ? payload.data : [],
      total_pages: Math.max(1, Math.ceil(total / state.per_page)),
      total,
    };
  },
});

interface DashboardSummaryState {
  summary: DashboardSummary | null;
  load: () => Promise<void>;
}

const use_dashboard_summary = create<DashboardSummaryState>((set) => ({
  summary: null,
  load: async () => {
    try {
      const response = await fetch("/admin/api/dashboard-summary?recent_limit=0");
      if (!response.ok) throw new Error("Failed to fetch dashboard summary");
      const data = (await response.json()) as DashboardSummary;
      set({ summary: data });
    } catch {
      set({ summary: null });
    }
  },
}));

export function DashboardPanel() {
  const summary = use_dashboard_summary((state) => state.summary);
  const load_summary = use_dashboard_summary((state) => state.load);

  useEffect(() => {
    void load_summary();
  }, [load_summary]);

  return (
    <div className="app-content">
      <div className="container-fluid">
        <SummaryCards summary={summary} />
        <DeviceBreakdown items={summary?.device_breakdown} />
        <ActivityTable />
        <VisitsTable />
      </div>
    </div>
  );
}

function SummaryCards({ summary }: { summary: DashboardSummary | null }) {
  const cards: Array<[string, string, string, string]> = [
    ["visitorCount", "Visitors Per Click", "text-bg-success", "bi-graph-up"],
    ["botCount", "Bots Per Click", "text-bg-danger", "bi-robot"],
    ["musicCount", "Music Posts", "text-bg-primary", "bi-music-note-list"],
    ["galleryCount", "Gallery Posts", "text-bg-info", "bi-images"],
    ["videoCount", "Video Posts", "text-bg-warning", "bi-camera-video"],
    ["keyProjectCount", "Key Projects", "text-bg-secondary", "bi-kanban"],
    ["companyRoadmapCount", "Company Roadmaps", "text-bg-dark", "bi-diagram-3"],
  ];
  const values: Record<string, number> = {
    visitorCount: Number(summary?.visitor_total_count || 0),
    botCount: Number(summary?.bot_total_count || 0),
    musicCount: Number(summary?.total_music || 0),
    galleryCount: Number(summary?.total_gallery || 0),
    videoCount: Number(summary?.total_video || 0),
    keyProjectCount: Number(summary?.total_projects || 0),
    companyRoadmapCount: Number(summary?.total_roadmaps || 0),
  };

  return (
    <div className="row justify-content-center text-center g-3 dash-cards">
      {cards.map(([id, label, color, icon]) => (
        <div key={id} className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
          <div className={`small-box ${color}`}>
            <div className="inner">
              <h3 id={id}>{values[id]}</h3>
              <p>{label}</p>
            </div>
            <div className="icon">
              <i className={`bi ${icon}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DeviceBreakdown({ items }: { items?: DeviceBreakdownEntry[] }) {
  const rows = (Array.isArray(items) ? items : [])
    .map((item) => ({
      label: String(item?.label || "Other"),
      count: Math.max(0, Number(item?.count || 0)),
    }))
    .filter((item) => item.count > 0);
  const total = rows.reduce((sum, item) => sum + item.count, 0);
  const gap = rows.length > 1 ? Math.min(4, DEVICE_CHART_CIRCUMFERENCE * 0.008) : 0;
  let offset = 0;

  return (
    <div className="row mt-3">
      <div className="col-12">
        <div className="card shadow-sm mb-4 visitor-devices-card">
          <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <h3 className="card-title mb-1">Visitor Devices</h3>
              <p className="visitor-devices-subtitle mb-0">
                How your visitors reach you, by operating system
              </p>
            </div>
          </div>
          <div className="card-body">
            <div className="visitor-devices-layout">
              <div className="visitor-devices-chart-wrap" id="deviceBreakdownChart">
                <svg
                  className="visitor-devices-chart"
                  viewBox="0 0 220 220"
                  role="img"
                  aria-label="Visitor device distribution"
                >
                  <circle className="visitor-devices-ring-bg" cx="110" cy="110" r="82" />
                  <g id="deviceDonutSegments">
                    {rows.map((row, index) => {
                      const share = total > 0 ? row.count / total : 0;
                      const arcLength = Math.max(share * DEVICE_CHART_CIRCUMFERENCE - gap, 0.6);
                      const segmentOffset = offset;
                      offset += share * DEVICE_CHART_CIRCUMFERENCE;
                      return (
                        <circle
                          key={row.label}
                          className="visitor-devices-segment"
                          cx="110"
                          cy="110"
                          r={DEVICE_CHART_RADIUS}
                          transform="rotate(-90 110 110)"
                          stroke={DEVICE_CHART_COLORS[index % DEVICE_CHART_COLORS.length]}
                          strokeDasharray={`${arcLength} ${DEVICE_CHART_CIRCUMFERENCE - arcLength}`}
                          strokeDashoffset={String(-segmentOffset)}
                          tabIndex={0}
                          role="img"
                          aria-label={`${row.label}: ${Math.round(share * 100)}% (${row.count} visits)`}
                        />
                      );
                    })}
                  </g>
                </svg>
                <div className="visitor-devices-center">
                  <strong id="deviceBreakdownTotalCount">{total.toLocaleString()}</strong>
                  <span>total visits</span>
                </div>
              </div>
              <div className="visitor-devices-details">
                <ul className="visitor-devices-legend" id="deviceBreakdownLegend">
                  {rows.map((row, index) => (
                    <li key={row.label} className="visitor-devices-legend-item">
                      <span
                        className="visitor-devices-swatch"
                        style={{
                          ["--device-color" as string]:
                            DEVICE_CHART_COLORS[index % DEVICE_CHART_COLORS.length],
                        }}
                      />
                      <span className="visitor-devices-legend-text">
                        <span className="visitor-devices-legend-label">{row.label}</span>
                        <span className="visitor-devices-legend-count">
                          {row.count.toLocaleString()} {row.count === 1 ? "visit" : "visits"}
                        </span>
                      </span>
                      <span className="visitor-devices-legend-value">
                        {total > 0 ? `${Math.round((row.count / total) * 100)}%` : "0%"}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="visitor-devices-empty" id="deviceBreakdownEmpty" hidden={rows.length > 0}>
                  No visitor device data yet. New visits will appear here.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ActivityTable() {
  const rows = use_activity_table((state) => state.rows);
  const total = use_activity_table((state) => state.total);
  const page = use_activity_table((state) => state.page);
  const perPage = use_activity_table((state) => state.per_page);
  const order = use_activity_table((state) => state.order);
  const search = use_activity_table((state) => state.search);
  const loading = use_activity_table((state) => state.loading);
  const reload = use_activity_table((state) => state.reload);
  const setPage = use_activity_table((state) => state.set_page);
  const setPerPage = use_activity_table((state) => state.set_per_page);
  const setOrder = use_activity_table((state) => state.set_order);
  const setSearch = use_activity_table((state) => state.set_search);

  const perPageRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  use_table_url(use_activity_table, "activity");

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(searchRef.current?.value || "");
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage + 1;
  const end = start + rows.length - 1;

  const deleteRecord = useCallback((recordId: string) => {
    window.confirmDelete("Are you sure you want to delete this activity record?", async () => {
      const response = await fetch("/admin/api/delete-activity", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record_ids: [recordId] }),
      });
      const data = await read_json<ActionResponse>(response);
      if (response.ok && data?.ok !== false) {
        window.notify(data?.message || "Record deleted.", "success");
        void reload();
      } else {
        window.notify(data?.message || "Delete failed.", "error");
      }
    });
  }, []);

  const clearAll = useCallback(() => {
    window.confirmDelete("Clear all recent activity records?", async () => {
      const response = await fetch("/admin/api/clear-all-activity", { method: "DELETE" });
      const data = await read_json<ActionResponse>(response);
      if (response.ok && data?.ok !== false) {
        window.notify(data?.message || "All activity cleared.", "success");
        void reload();
      } else {
        window.notify(data?.message || "Failed to clear activity.", "error");
      }
    });
  }, []);

  return (
    <div className="row mt-3">
      <div className="col-12">
        <div className="card shadow-sm mb-4">
          <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 admin-table-toolbar">
            <h3 className="card-title">Recent Activity</h3>
            <div className="d-flex flex-wrap align-items-center gap-2 ms-auto admin-table-filters">
              <div className="admin-table-show">
                <label htmlFor="activityPerPage" className="mb-0">
                  Show
                </label>
                <select
                  ref={perPageRef}
                  id="activityPerPage"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "auto" }}
                  value={perPage}
                  onChange={() => {
                    setPerPage(Number(perPageRef.current?.value) || 10);
                    setPage(1);
                  }}
                >
                  {PER_PAGE_OPTIONS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <input
                ref={searchRef}
                id="activitySearchInput"
                type="search"
                className="form-control form-control-sm admin-table-filter-input"
                style={{ width: "220px" }}
                placeholder="Search user, method, path, details"
                defaultValue={search}
                onInput={handleSearch}
              />
              <select
                ref={orderRef}
                id="activityOrderSelect"
                className="form-select form-select-sm admin-table-filter-select"
                style={{ width: "150px" }}
                value={order}
                onChange={() => {
                  setOrder(orderRef.current?.value || "desc");
                  setPage(1);
                }}
              >
                <option value="desc">Newest First</option>
                <option value="asc">Oldest First</option>
              </select>
              <button
                id="clearActivityBtn"
                type="button"
                className="btn btn-outline-danger btn-sm"
                disabled={loading || total === 0}
                onClick={clearAll}
              >
                <i className="bi bi-trash" /> Clear All
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="table-responsive-wrapper">
              <table className="table table-bordered table-hover">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: "180px" }}>Timestamp</th>
                    <th style={{ width: "120px" }}>User</th>
                    <th style={{ width: "90px" }}>Method</th>
                    <th>Action / Path</th>
                    <th>Details</th>
                    <th style={{ width: "80px" }}>Action</th>
                  </tr>
                </thead>
                <tbody id="recentActivityTableBody">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="text-center">
                        Loading...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted">
                        No recent activity.
                      </td>
                    </tr>
                  ) : (
                    rows.map((item, index) => {
                      const recordId = recordIdOf(item);
                      const timestamp = item.timestamp ? new Date(item.timestamp) : new Date();
                      let details = activityDetails(item);
                      if (details.length > 200) details = `${details.slice(0, 200)}...`;
                      return (
                        <tr key={recordId || index} data-record-id={recordId}>
                          <td className="small text-muted">{formatTimestamp(timestamp)}</td>
                          <td>{String(item.user_id || item.user || "-")}</td>
                          <td>{String(item.method || "-")}</td>
                          <td>{String(item.path || item.action || "")}</td>
                          <td>
                            <pre className="mb-0 small">{details}</pre>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm py-0 px-1 activity-delete-btn"
                              title="Delete"
                              onClick={() => deleteRecord(recordId)}
                            >
                              <i className="bi bi-trash" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="d-flex justify-content-between align-items-center mt-3">
              <button
                id="activityPrevPage"
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Prev
              </button>
              <span id="activityPageInfo">
                {rows.length === 0 ? "" : `${start}-${end} of ${total}`}
              </span>
              <button
                id="activityNextPage"
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VisitsTable() {
  const rows = use_visits_table((state) => state.rows);
  const total = use_visits_table((state) => state.total);
  const page = use_visits_table((state) => state.page);
  const perPage = use_visits_table((state) => state.per_page);
  const order = use_visits_table((state) => state.order);
  const search = use_visits_table((state) => state.search);
  const loading = use_visits_table((state) => state.loading);
  const reload = use_visits_table((state) => state.reload);
  const setPage = use_visits_table((state) => state.set_page);
  const setPerPage = use_visits_table((state) => state.set_per_page);
  const setOrder = use_visits_table((state) => state.set_order);
  const setSearch = use_visits_table((state) => state.set_search);

  const perPageRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  use_table_url(use_visits_table, "visits");

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(searchRef.current?.value || "");
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage + 1;
  const end = start + rows.length - 1;

  const deleteRecord = useCallback((recordId: string) => {
    if (!recordId) return;
    window.confirmDelete("Are you sure you want to delete this visit record?", async () => {
      const response = await fetch(`/admin/api/delete-visits/${recordId}`, { method: "DELETE" });
      const data = await read_json<ActionResponse>(response);
      if (response.ok && data?.ok !== false) {
        window.notify("Record deleted.", "success");
        void reload();
      } else {
        window.notify(data?.message || "Delete failed.", "error");
      }
    });
  }, []);

  const clearAll = useCallback(() => {
    window.confirmDelete("Clear all visitor records?", async () => {
      const response = await fetch("/admin/api/clear-all-visitors", { method: "DELETE" });
      const data = await read_json<ActionResponse>(response);
      if (response.ok && data?.ok !== false) {
        window.notify(data?.message || "All visitors cleared.", "success");
        void reload();
      } else {
        window.notify(data?.message || "Failed to clear visitors.", "error");
      }
    });
  }, []);

  return (
    <div className="content-wrapper">
      <section className="content">
        <div className="container-fluid">
          <div className="card shadow-sm mb-4">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 admin-table-toolbar">
              <h3 className="card-title">Visitor Analytics</h3>
              <div className="d-flex flex-wrap align-items-center gap-2 ms-auto admin-table-filters">
                <div className="admin-table-show">
                  <label htmlFor="visitsPerPage" className="mb-0">
                    Show
                  </label>
                  <select
                    ref={perPageRef}
                    id="visitsPerPage"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "auto" }}
                    value={perPage}
                    onChange={() => {
                      setPerPage(Number(perPageRef.current?.value) || 10);
                      setPage(1);
                    }}
                  >
                    {PER_PAGE_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  ref={searchRef}
                  id="visitsSearchInput"
                  type="search"
                  className="form-control form-control-sm admin-table-filter-input"
                  style={{ width: "220px" }}
                  placeholder="Search system, device, browser, page, source, ip..."
                  defaultValue={search}
                  onInput={handleSearch}
                />
                <select
                  ref={orderRef}
                  id="visitsOrderSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "150px" }}
                  value={order}
                  onChange={() => {
                    setOrder(orderRef.current?.value || "desc");
                    setPage(1);
                  }}
                >
                  <option value="desc">Newest First</option>
                  <option value="asc">Oldest First</option>
                </select>
                <button
                  id="clearVisitsBtn"
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  disabled={loading || total === 0}
                  onClick={clearAll}
                >
                  <i className="bi bi-trash" /> Clear All
                </button>
              </div>
            </div>
            <div className="card-body">
              <div className="table-responsive-wrapper">
                <table className="table table-bordered table-hover">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: "120px" }}>System</th>
                      <th style={{ width: "90px" }}>Device</th>
                      <th style={{ width: "90px" }}>Browser</th>
                      <th style={{ width: "90px" }}>OS</th>
                      <th style={{ width: "100px" }}>Source</th>
                      <th style={{ width: "110px" }}>Page</th>
                      <th style={{ width: "130px" }}>IP Address</th>
                      <th style={{ width: "100px" }}>City</th>
                      <th style={{ width: "100px" }}>Country</th>
                      <th style={{ width: "150px" }}>Timestamp</th>
                      <th style={{ width: "80px" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody id="visitsTableBody">
                    {loading ? (
                      <tr>
                        <td colSpan={11} className="text-center">
                          Loading...
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="text-center text-muted">
                          No visit records found.
                        </td>
                      </tr>
                    ) : (
                      rows.map((item, index) => {
                        const recordId = recordIdOf(item);
                        return (
                          <tr key={recordId || index} data-record-id={recordId}>
                            <td>{String(item.system || "-")}</td>
                            <td>{String(item.device || "-")}</td>
                            <td>{String(item.browser || "-")}</td>
                            <td>{String(item.os || "-")}</td>
                            <td>{formatSiteLabel(item)}</td>
                            <td>{String(item.page || "-")}</td>
                            <td>{String(item.ip_address || "Unknown")}</td>
                            <td>{String(item.city || "-")}</td>
                            <td>{String(item.country || "-")}</td>
                            <td className="small text-muted">{formatVisitTimestamp(item)}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm py-0 px-1 visit-delete-btn"
                                title="Delete"
                                onClick={() => deleteRecord(recordId)}
                              >
                                <i className="bi bi-trash" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="d-flex justify-content-between align-items-center mt-3">
                <button
                  id="visitsPrevPage"
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  Prev
                </button>
                <span id="visitsPageInfo">
                  {rows.length === 0 ? "" : `${start}-${end} of ${total}`}
                </span>
                <button
                  id="visitsNextPage"
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

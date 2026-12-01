"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { create_table_store } from "@/stores/table-store";
import { use_table_url } from "@/stores/use-table-url";

interface BuiltAppItem {
  _id: string;
  name?: Record<string, string>;
  slug?: string;
  short_description?: Record<string, string>;
  full_description?: Record<string, string[]>;
  platform?: string;
  version?: string;
  icon?: string;
  icon_image_url?: string;
  download_url?: string;
  sort_order?: number;
  is_active?: boolean;
  technologies?: TechRow[];
  snapshots?: Snapshot[];
}

interface TechRow {
  key: string;
  label: string;
  icon: string;
  value: string;
}

interface Snapshot {
  id?: string;
  image_url?: string;
  sort_order?: number;
}

interface SnapshotDraft {
  key: string;
  id: string;
  imageUrl: string;
  file: File | null;
}

interface BuiltAppListResponse {
  apps?: BuiltAppItem[];
  total_pages?: number;
}

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20];
const PLATFORMS = ["Mobile", "Desktop"];
const TECH_KEY_OPTIONS: Array<[string, string]> = [
  ["engine", "Game Engine"],
  ["language", "Language"],
  ["framework", "Framework"],
  ["backend", "Backend"],
  ["database", "Database"],
  ["storage", "Storage"],
  ["platform", "Platform"],
  ["tooling", "Tooling"],
  ["custom", "Custom label"],
];
const TECH_DEFAULT_ICONS: Record<string, string> = {
  engine: "game-controller-outline",
  language: "code-slash-outline",
  framework: "layers-outline",
  backend: "server-outline",
  database: "albums-outline",
  storage: "archive-outline",
  platform: "phone-portrait-outline",
  tooling: "construct-outline",
  custom: "pricetag-outline",
};

let snapshot_key_counter = 0;

function next_snapshot_key(): string {
  snapshot_key_counter += 1;
  return `snapshot-${snapshot_key_counter}`;
}

function split_paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function empty_tech_row(): TechRow {
  return { key: "custom", label: "", icon: "", value: "" };
}

function snapshot_drafts_from(app: BuiltAppItem): SnapshotDraft[] {
  return (app.snapshots || []).map((snapshot) => ({
    key: next_snapshot_key(),
    id: String(snapshot.id || ""),
    imageUrl: String(snapshot.image_url || ""),
    file: null,
  }));
}

function hide_modal(modal: HTMLElement | null): void {
  if (!modal) return;
  window.bootstrap?.Modal.getInstance(modal)?.hide();
}

function tech_rows_from(app?: BuiltAppItem): TechRow[] {
  const rows = (app?.technologies || []).map((tech) => ({
    key: String(tech.key || "custom").toLowerCase(),
    label: tech.label || "",
    icon: tech.icon || "",
    value: tech.value || "",
  }));
  return rows.length ? rows : [empty_tech_row()];
}

function serialize_tech_rows(rows: TechRow[]): TechRow[] {
  return rows
    .map((row) => {
      const key = row.key || "custom";
      const custom = key === "custom";
      return {
        key,
        label: custom ? row.label.trim() : "",
        icon: custom ? row.icon.trim() : "",
        value: row.value.trim(),
      };
    })
    .filter((row) => row.value);
}

function platform_color(platform?: string): string {
  return String(platform).toLowerCase() === "mobile" ? "primary" : "dark";
}

const use_built_apps_table = create_table_store<
  BuiltAppItem,
  { platform: string; is_active: string }
>({
  endpoint: "/admin/api/built-app-list",
  initial_order: "asc",
  initial_filters: { platform: "", is_active: "" },
  parse: (data) => {
    const payload = (data ?? {}) as BuiltAppListResponse;
    return {
      rows: Array.isArray(payload.apps) ? payload.apps : [],
      total_pages: Number(payload.total_pages) || 1,
    };
  },
});

export function BuiltAppsPanel() {
  const rows = use_built_apps_table((state) => state.rows);
  const totalPages = use_built_apps_table((state) => state.total_pages);
  const page = use_built_apps_table((state) => state.page);
  const perPage = use_built_apps_table((state) => state.per_page);
  const order = use_built_apps_table((state) => state.order);
  const search = use_built_apps_table((state) => state.search);
  const platformFilter = use_built_apps_table((state) => state.filters.platform);
  const activeFilter = use_built_apps_table((state) => state.filters.is_active);
  const loading = use_built_apps_table((state) => state.loading);
  const failed = use_built_apps_table((state) => state.failed);
  const create_record = use_built_apps_table((state) => state.create);
  const remove_record = use_built_apps_table((state) => state.remove);
  const setPage = use_built_apps_table((state) => state.set_page);
  const setPerPage = use_built_apps_table((state) => state.set_per_page);
  const setOrder = use_built_apps_table((state) => state.set_order);
  const setSearch = use_built_apps_table((state) => state.set_search);
  const setFilter = use_built_apps_table((state) => state.set_filter);
  const [addVersion, setAddVersion] = useState(0);
  const [addSaving, setAddSaving] = useState(false);

  const addModalRef = useRef<HTMLDivElement>(null);
  const addDialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const platformRef = useRef<HTMLSelectElement>(null);
  const activeRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [addFullscreen, setAddFullscreen] = useState(false);

  use_table_url(use_built_apps_table, "built_apps");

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
    }, 300);
  }, []);

  const deleteApp = useCallback((app: BuiltAppItem) => {
    const name = app.name?.en || app.slug || "Untitled";
    window.confirmDelete(
      `Are you sure you want to delete <strong>${name}</strong>? Its snapshots will also be removed.`,
      async () => {
        const result = await remove_record(
          { url: `/admin/api/delete-built-app/${app._id}` },
          { success: "Deleted", failure: "Failed to delete app", server_error: true },
        );
        window.notify(result.message, result.ok ? "success" : "error");
      }
    );
  }, [remove_record]);

  const toggleAddFullscreen = useCallback(() => {
    const dialog = addDialogRef.current;
    if (!dialog) return;
    dialog.classList.toggle("modal-fullscreen");
    const isFull = dialog.classList.contains("modal-fullscreen");
    const body = dialog.querySelector(".modal-body") as HTMLElement | null;
    if (body) body.style.maxHeight = isFull ? "calc(100vh - 120px)" : "";
    setAddFullscreen(isFull);
  }, []);

  return (
    <div className="app-content">
      <div className="container-fluid">
        <div className="card">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 admin-table-toolbar">
              <div className="d-flex flex-wrap align-items-center gap-2 admin-table-filters">
                <div className="d-flex align-items-center gap-2 admin-table-show">
                  <label htmlFor="perPageSelect" className="form-label mb-0">
                    Show
                  </label>
                  <select
                    ref={perPageRef}
                    id="perPageSelect"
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
                  <span>entries</span>
                </div>
                <input
                  ref={searchRef}
                  id="searchInput"
                  type="search"
                  className="form-control form-control-sm admin-table-filter-input"
                  style={{ width: "220px" }}
                  placeholder="Search apps, slug, or stack"
                  defaultValue={search}
                  onInput={handleSearch}
                />
                <select
                  ref={orderRef}
                  id="orderSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "150px" }}
                  value={order}
                  onChange={() => {
                    setOrder(orderRef.current?.value || "asc");
                    setPage(1);
                  }}
                >
                  <option value="asc">Sort Order</option>
                  <option value="desc">Newest First</option>
                </select>
                <select
                  ref={platformRef}
                  id="platformFilterSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "150px" }}
                  value={platformFilter}
                  onChange={() => {
                    setFilter("platform", platformRef.current?.value || "");
                  }}
                >
                  <option value="">All Platforms</option>
                  {PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </select>
                <select
                  ref={activeRef}
                  id="activeFilterSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "150px" }}
                  value={activeFilter}
                  onChange={() => {
                    setFilter("is_active", activeRef.current?.value || "");
                  }}
                >
                  <option value="">All Visibility</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
              <button
                className="btn btn-success admin-table-action"
                data-bs-toggle="modal"
                data-bs-target="#addAppModal"
                onMouseDown={() => setAddVersion((value) => value + 1)}
              >
                <i className="bi bi-plus-circle" /> Add App
              </button>
            </div>

            <div className="table-responsive-wrapper">
              <table className="table table-bordered table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Slug</th>
                    <th>Platform</th>
                    <th>Version</th>
                    <th>Snapshots</th>
                    <th>Sort</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody id="builtAppsTableBody">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        Loading...
                      </td>
                    </tr>
                  ) : failed ? (
                    <tr>
                      <td colSpan={9} className="text-center text-danger">
                        Error loading built apps
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        No built apps found
                      </td>
                    </tr>
                  ) : (
                    rows.map((app, index) => {
                      const name = app.name?.en || app.slug || "Untitled";
                      const snapshots = Array.isArray(app.snapshots) ? app.snapshots : [];
                      return (
                        <tr key={app._id}>
                          <td>{(page - 1) * perPage + index + 1}</td>
                          <td>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                maxWidth: 220,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                              title={name}
                            >
                              {app.icon_image_url ? (
                                <img
                                  src={app.icon_image_url}
                                  alt=""
                                  style={{
                                    width: 28,
                                    height: 28,
                                    objectFit: "cover",
                                    borderRadius: 8,
                                    border: "1px solid #ddd",
                                    flexShrink: 0,
                                  }}
                                />
                              ) : null}
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                                {name}
                              </span>
                            </div>
                          </td>
                          <td>
                            <code>{app.slug || ""}</code>
                          </td>
                          <td>
                            <span className={`badge text-bg-${platform_color(app.platform)}`}>
                              {app.platform || "Mobile"}
                            </span>
                          </td>
                          <td>{app.version || "-"}</td>
                          <td>
                            <span className="badge text-bg-info">{snapshots.length}</span>
                          </td>
                          <td>{Number(app.sort_order || 0)}</td>
                          <td>
                            {app.is_active === false ? (
                              <span className="badge text-bg-secondary">No</span>
                            ) : (
                              <span className="badge text-bg-success">Yes</span>
                            )}
                          </td>
                          <td>
                            <div className="ba-admin-actions">
                              <button
                                className="btn btn-sm btn-primary me-1"
                                data-bs-toggle="modal"
                                data-bs-target={`#editAppModal_${page}_${index}`}
                              >
                                <i className="bi bi-pencil" /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger built-app-delete-btn"
                                data-record-id={app._id}
                                onClick={() => deleteApp(app)}
                              >
                                <i className="bi bi-trash" /> Delete
                              </button>
                            </div>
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
                id="prevPage"
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Prev
              </button>
              <span id="pageInfo">
                Page {page} | {totalPages}
              </span>
              <button
                id="nextPage"
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>

            <div id="builtAppModals">
              {rows.map((app, index) => (
                <EditAppModal
                  key={`edit-${app._id}`}
                  app={app}
                  suffix={`_${page}_${index}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div ref={addModalRef} className="modal fade" id="addAppModal" tabIndex={-1} aria-hidden="true">
        <div ref={addDialogRef} className="modal-dialog modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title me-auto">Add Built App</h5>
              <div className="d-flex align-items-center gap-1">
                <button
                  type="button"
                  className="btn p-1 preview-header-btn"
                  id="addBuiltAppMaximizeBtn"
                  aria-label="Maximize"
                  title="Maximize"
                  onClick={toggleAddFullscreen}
                >
                  <i
                    className={addFullscreen ? "bi bi-fullscreen-exit" : "bi bi-arrows-fullscreen"}
                  />
                </button>
                <button
                  type="button"
                  className="btn p-1 preview-header-btn"
                  data-bs-dismiss="modal"
                  aria-label="Close"
                >
                  <i className="bi bi-x-lg" />
                </button>
              </div>
            </div>
            <div className="modal-body">
              <AppForm
                key={`add-${addVersion}`}
                mode="add"
                formId="addBuiltAppForm"
                onSavingChange={setAddSaving}
                onSave={async (formData) => {
                  const result = await create_record(
                    { url: "/admin/api/add-built-app", body: formData },
                    { success: "Added", failure: "Failed to add app", server_error: true },
                  );
                  window.notify(result.message, result.ok ? "success" : "error");
                  if (!result.ok) return;
                  hide_modal(addModalRef.current);
                  setAddVersion((value) => value + 1);
                }}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-success"
                id="addAppBtn"
                form="addBuiltAppForm"
                disabled={addSaving}
              >
                {addSaving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm"
                      role="status"
                      aria-hidden="true"
                    />{" "}
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppForm({
  mode,
  formId,
  app,
  suffix = "",
  onSave,
  onSavingChange,
}: {
  mode: "add" | "edit";
  formId: string;
  app?: BuiltAppItem;
  suffix?: string;
  onSave: (formData: FormData) => Promise<void>;
  onSavingChange?: (saving: boolean) => void;
}) {
  const [name, setName] = useState({
    en: app?.name?.en || "",
    ceb: app?.name?.ceb || "",
    fr: app?.name?.fr || "",
    fil_PH: app?.name?.fil_PH || "",
  });
  const [shortDescription, setShortDescription] = useState({
    en: app?.short_description?.en || "",
    ceb: app?.short_description?.ceb || "",
    fr: app?.short_description?.fr || "",
    fil_PH: app?.short_description?.fil_PH || "",
  });
  const [fullDescription, setFullDescription] = useState({
    en: (app?.full_description?.en || []).join("\n\n"),
    ceb: (app?.full_description?.ceb || []).join("\n\n"),
    fr: (app?.full_description?.fr || []).join("\n\n"),
    fil_PH: (app?.full_description?.fil_PH || []).join("\n\n"),
  });
  const [slug, setSlug] = useState(app?.slug || "");
  const [platform, setPlatform] = useState(app?.platform || "Mobile");
  const [version, setVersion] = useState(app?.version || "");
  const [icon, setIcon] = useState(app?.icon || "");
  const [downloadUrl, setDownloadUrl] = useState(app?.download_url || "");
  const [sortOrder, setSortOrder] = useState(String(Number(app?.sort_order || 0)));
  const [isActive, setIsActive] = useState(app?.is_active !== false);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [techRows, setTechRows] = useState<TechRow[]>(() => tech_rows_from(app));
  const [snapshots, setSnapshots] = useState<SnapshotDraft[]>(() =>
    app ? snapshot_drafts_from(app) : []
  );
  const [snapshotFiles, setSnapshotFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const setLocalized = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<Record<string, string>>>,
      locale: string,
      value: string
    ) => {
      setter((current) => ({ ...current, [locale]: value }));
    },
    []
  );

  const updateTech = useCallback((index: number, patch: Partial<TechRow>) => {
    setTechRows((rows) =>
      rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    );
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!name.en.trim()) {
        window.notify("English name is required.", "warning");
        return;
      }

      const formData = new FormData();
      formData.append("name", JSON.stringify(name));
      formData.append("short_description", JSON.stringify(shortDescription));
      formData.append(
        "full_description",
        JSON.stringify({
          en: split_paragraphs(fullDescription.en),
          ceb: split_paragraphs(fullDescription.ceb),
          fr: split_paragraphs(fullDescription.fr),
          fil_PH: split_paragraphs(fullDescription.fil_PH),
        })
      );
      if (mode === "edit") formData.append("slug", slug.trim());
      formData.append("platform", platform);
      formData.append("version", version.trim());
      formData.append("icon", icon.trim());
      formData.append("download_url", downloadUrl.trim());
      formData.append("sort_order", sortOrder || "0");
      formData.append("is_active", isActive ? "true" : "false");
      formData.append("technologies", JSON.stringify(serialize_tech_rows(techRows)));
      if (iconFile) formData.append("icon_image_file", iconFile);

      if (mode === "add") {
        snapshotFiles.forEach((file) => formData.append("snapshot_files", file));
      } else {
        const meta: Array<Record<string, unknown>> = [];
        const stamp = Date.now();
        snapshots.forEach((draft, index) => {
          let imageField = "";
          if (draft.file) {
            imageField = `snapshot_file_${stamp}_${index}_${Math.random().toString(36).slice(2, 8)}`;
            formData.append(imageField, draft.file);
          }
          if (!imageField && !draft.id) return;
          meta.push({ id: draft.id || null, image_field: imageField, sort_order: index });
        });
        formData.append("snapshots_meta", JSON.stringify(meta));
      }

      setSaving(true);
      onSavingChange?.(true);
      try {
        await onSave(formData);
      } catch (error) {
        console.error(error);
        window.notify(error instanceof Error ? error.message : "Failed to save app", "error");
      } finally {
        setSaving(false);
        onSavingChange?.(false);
      }
    },
    [
      downloadUrl,
      fullDescription,
      icon,
      iconFile,
      isActive,
      mode,
      name,
      platform,
      shortDescription,
      slug,
      snapshotFiles,
      snapshots,
      sortOrder,
      techRows,
      version,
      onSave,
      onSavingChange,
    ]
  );

  return (
    <form id={formId} onSubmit={handleSubmit}>
      <div className="row g-3">
        {(["en", "ceb", "fr", "fil_PH"] as const).map((locale) => (
          <div className="col-md-6" key={`name-${locale}`}>
            <label className="form-label">Name ({locale === "fil_PH" ? "Fil" : locale})</label>
            <input
              type="text"
              id={`${mode}Name${locale === "fil_PH" ? "Fil" : locale[0].toUpperCase() + locale.slice(1)}${suffix}`}
              className="form-control"
              value={name[locale]}
              required={locale === "en"}
              onChange={(event) =>
                setLocalized(setName as React.Dispatch<React.SetStateAction<Record<string, string>>>, locale, event.target.value)
              }
            />
          </div>
        ))}

        {mode === "edit" ? (
          <div className="col-md-3">
            <label className="form-label">Slug</label>
            <input
              type="text"
              id={`editSlug${suffix}`}
              className="form-control"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            />
          </div>
        ) : null}
        <div className={mode === "edit" ? "col-md-3" : "col-md-4"}>
          <label className="form-label">Platform</label>
          <select
            className="form-select"
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
          >
            {PLATFORMS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className={mode === "edit" ? "col-md-3" : "col-md-4"}>
          <label className="form-label">Version</label>
          <input
            type="text"
            className="form-control"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
          />
        </div>
        <div className={mode === "edit" ? "col-md-3" : "col-md-4"}>
          <label className="form-label">Sort Order</label>
          <input
            type="number"
            className="form-control"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label">Icon (ion-icon name)</label>
          <input
            type="text"
            className="form-control"
            value={icon}
            onChange={(event) => setIcon(event.target.value)}
          />
        </div>
        <div className="col-md-6">
          <label className="form-label">Download URL</label>
          <input
            type="url"
            className="form-control"
            value={downloadUrl}
            onChange={(event) => setDownloadUrl(event.target.value)}
          />
        </div>

        <div className="col-12">
          <label className="form-label">App Icon Image (optional)</label>
          {app?.icon_image_url ? (
            <div className="mb-2">
              <img
                src={app.icon_image_url}
                alt="App icon preview"
                style={{
                  width: 64,
                  height: 64,
                  objectFit: "cover",
                  borderRadius: 14,
                  border: "1px solid #ddd",
                }}
              />
            </div>
          ) : null}
          <input
            type="file"
            className="form-control"
            accept="image/*"
            onChange={(event) => setIconFile(event.target.files?.[0] ?? null)}
          />
          <div className="form-text">
            Shown on the portfolio showcase card and the app details header.
          </div>
        </div>

        <div className="col-12">
          <label className="form-label">Short Description (EN)</label>
          <textarea
            className="form-control"
            rows={2}
            value={shortDescription.en}
            onChange={(event) =>
              setLocalized(
                setShortDescription as React.Dispatch<React.SetStateAction<Record<string, string>>>,
                "en",
                event.target.value
              )
            }
          />
        </div>
        {(["ceb", "fr", "fil_PH"] as const).map((locale) => (
          <div className="col-md-4" key={`short-${locale}`}>
            <label className="form-label">Short Description ({locale === "fil_PH" ? "Fil" : locale})</label>
            <textarea
              className="form-control"
              rows={2}
              value={shortDescription[locale]}
              onChange={(event) =>
                setLocalized(
                  setShortDescription as React.Dispatch<React.SetStateAction<Record<string, string>>>,
                  locale,
                  event.target.value
                )
              }
            />
          </div>
        ))}

        <div className="col-12">
          <label className="form-label">Full Description (EN)</label>
          <textarea
            className="form-control"
            rows={4}
            value={fullDescription.en}
            onChange={(event) =>
              setLocalized(
                setFullDescription as React.Dispatch<React.SetStateAction<Record<string, string>>>,
                "en",
                event.target.value
              )
            }
          />
        </div>
        {(["ceb", "fr", "fil_PH"] as const).map((locale) => (
          <div className="col-md-4" key={`full-${locale}`}>
            <label className="form-label">Full Description ({locale === "fil_PH" ? "Fil" : locale})</label>
            <textarea
              className="form-control"
              rows={4}
              value={fullDescription[locale]}
              onChange={(event) =>
                setLocalized(
                  setFullDescription as React.Dispatch<React.SetStateAction<Record<string, string>>>,
                  locale,
                  event.target.value
                )
              }
            />
          </div>
        ))}

        <div className="col-12">
          <div className="card border">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Technologies</strong>
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => setTechRows((rows) => [...rows, empty_tech_row()])}
              >
                <i className="bi bi-plus" /> Add Technology
              </button>
            </div>
            <div className="card-body">
              <p className="text-muted small mb-2">
                Shown as a spec sheet on the app details page. Choose &quot;Custom label&quot; to
                write your own row name and Ionicons icon.
              </p>
              <div className="d-grid gap-2">
                {techRows.map((row, index) => {
                  const isCustom = row.key === "custom";
                  return (
                    <div key={`tech-${index}`} className="app-tech-row border rounded p-2">
                      <div className="row g-2 align-items-center">
                        <div className="col-12 col-md-3">
                          <select
                            className="form-select form-select-sm"
                            aria-label="Technology category"
                            value={row.key}
                            onChange={(event) => {
                              const key = event.target.value;
                              updateTech(index, {
                                key,
                                label: key === "custom" ? row.label : "",
                                icon: key === "custom" ? row.icon : TECH_DEFAULT_ICONS[key] || "",
                              });
                            }}
                          >
                            {TECH_KEY_OPTIONS.map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-6 col-md-2">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            maxLength={40}
                            placeholder={isCustom ? "Row label" : "Auto label"}
                            value={isCustom ? row.label : ""}
                            disabled={!isCustom}
                            onChange={(event) => updateTech(index, { label: event.target.value })}
                          />
                        </div>
                        <div className="col-6 col-md-2">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            maxLength={60}
                            placeholder={isCustom ? "pricetag-outline" : ""}
                            value={row.icon}
                            disabled={!isCustom}
                            onChange={(event) => updateTech(index, { icon: event.target.value })}
                          />
                        </div>
                        <div className="col-12 col-md-4">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            maxLength={80}
                            placeholder="Unity 2022.3"
                            value={row.value}
                            onChange={(event) => updateTech(index, { value: event.target.value })}
                          />
                        </div>
                        <div className="col-12 col-md-1 text-md-end">
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            title="Remove technology"
                            onClick={() =>
                              setTechRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index))
                            }
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12">
          <div className="card border">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Snapshots</strong>
              {mode === "edit" ? (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() =>
                    setSnapshots((drafts) => [
                      ...drafts,
                      { key: next_snapshot_key(), id: "", imageUrl: "", file: null },
                    ])
                  }
                >
                  <i className="bi bi-plus" /> Add Snapshot
                </button>
              ) : null}
            </div>
            <div className="card-body">
              <p className="text-muted small mb-2">Removing a row deletes its image on save.</p>
              {mode === "add" ? (
                <input
                  type="file"
                  id="addSnapshotFiles"
                  className="form-control"
                  accept="image/*"
                  multiple
                  onChange={(event) => setSnapshotFiles(Array.from(event.target.files || []))}
                />
              ) : (
                <div className="d-grid gap-2">
                  {snapshots.map((draft) => (
                    <div key={draft.key} className="app-snapshot-row border rounded p-2">
                      <div className="row g-2 align-items-start">
                        <div className="col-md-4">
                          {draft.imageUrl ? (
                            <div className="mb-1">
                              <img
                                src={draft.imageUrl}
                                alt="Snapshot preview"
                                style={{
                                  width: "100%",
                                  maxHeight: 90,
                                  objectFit: "cover",
                                  borderRadius: 6,
                                  border: "1px solid #ddd",
                                }}
                              />
                            </div>
                          ) : null}
                          <input
                            type="file"
                            className="form-control form-control-sm"
                            accept="image/*"
                            onChange={(event) =>
                              setSnapshots((drafts) =>
                                drafts.map((item) =>
                                  item.key === draft.key
                                    ? { ...item, file: event.target.files?.[0] ?? null }
                                    : item
                                )
                              )
                            }
                          />
                          <div className="form-text">
                            {draft.imageUrl
                              ? "Upload to replace this snapshot."
                              : "Upload snapshot image."}
                          </div>
                        </div>
                        <div className="col-md-8 d-flex align-items-end justify-content-end">
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            title="Remove snapshot"
                            onClick={() =>
                              setSnapshots((drafts) => drafts.filter((item) => item.key !== draft.key))
                            }
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-12 form-check mt-2 ms-2">
          <input
            className="form-check-input"
            type="checkbox"
            id={`${mode}IsActive${suffix}`}
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          <label className="form-check-label" htmlFor={`${mode}IsActive${suffix}`}>
            Active (show on portfolio)
          </label>
        </div>
      </div>
      <button type="submit" hidden disabled={saving}>
        Save
      </button>
    </form>
  );
}

function EditAppModal({ app, suffix }: { app: BuiltAppItem; suffix: string }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const formId = `editAppForm${suffix}`;

  const toggleFullscreen = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.classList.toggle("modal-fullscreen");
    const isFull = dialog.classList.contains("modal-fullscreen");
    const body = dialog.querySelector(".modal-body") as HTMLElement | null;
    if (body) body.style.maxHeight = isFull ? "calc(100vh - 120px)" : "";
    setFullscreen(isFull);
  }, []);

  return (
    <div
      ref={modalRef}
      className="modal fade"
      id={`editAppModal${suffix}`}
      tabIndex={-1}
      aria-hidden="true"
    >
      <div ref={dialogRef} className="modal-dialog modal-lg">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto">Edit Built App</h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn edit-maximize-btn"
                data-target-modal={`editAppModal${suffix}`}
                aria-label="Maximize"
                title="Maximize"
                onClick={toggleFullscreen}
              >
                <i className={fullscreen ? "bi bi-fullscreen-exit" : "bi bi-arrows-fullscreen"} />
              </button>
              <button
                type="button"
                className="btn p-1 preview-header-btn"
                data-bs-dismiss="modal"
                aria-label="Close"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>
          <div className="modal-body">
            <AppForm
              mode="edit"
              formId={formId}
              app={app}
              onSavingChange={setSaving}
              suffix={suffix}
                              onSave={async (formData) => {
                  const result = await use_built_apps_table.getState().update(
                    { url: `/admin/api/update-built-app/${app._id}`, body: formData },
                    { success: "Updated", failure: "Failed to update app", server_error: true },
                  );
                  window.notify(result.message, result.ok ? "success" : "error");
                  if (result.ok) hide_modal(modalRef.current);
                }}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              id={`editAppBtn_${app._id}`}
              form={formId}
              disabled={saving}
            >
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  />{" "}
                  Saving...
                </>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

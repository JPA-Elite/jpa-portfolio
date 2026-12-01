"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { create_table_store } from "@/stores/table-store";
import { use_table_url } from "@/stores/use-table-url";

interface Activity {
  id?: string;
  image_url?: string;
  title?: string;
  caption?: string;
  title_i18n?: Record<string, string>;
  caption_i18n?: Record<string, string>;
}

interface RoadmapItem {
  _id: string;
  company_name?: string;
  role_title?: string;
  period?: string;
  employment_type?: string;
  location?: string;
  role_title_i18n?: Record<string, string> | null;
  definition?: string;
  definition_i18n?: Record<string, string> | null;
  summary?: string;
  summary_i18n?: Record<string, string> | null;
  highlights?: string[];
  highlights_i18n?: Record<string, string[]> | null;
  cover_image_url?: string;
  activities?: Activity[];
  accent_color?: string;
  sort_order?: number;
  is_active?: boolean;
}

interface RoadmapListResponse {
  roadmaps?: RoadmapItem[];
  total_pages?: number;
}

interface ActivityDraft {
  key: string;
  id: string;
  file: File | null;
  existingImageUrl: string;
  title: string;
  caption: string;
  titleCeb: string;
  titleFil: string;
  captionCeb: string;
  captionFil: string;
}

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
    openAdminImagePreview?: (url: string, title?: string) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20];
const EMPLOYMENT_TYPES = ["Internship", "Full-time", "Contract", "Freelance", "Experience"];

let activity_key_counter = 0;

function next_activity_key(): string {
  activity_key_counter += 1;
  return `activity-${activity_key_counter}`;
}

function activity_draft_from(activity: Activity): ActivityDraft {
  return {
    key: next_activity_key(),
    id: String(activity.id || ""),
    file: null,
    existingImageUrl: String(activity.image_url || ""),
    title: activity.title || "",
    caption: activity.caption || "",
    titleCeb: activity.title_i18n?.ceb || "",
    titleFil: activity.title_i18n?.fil_PH || "",
    captionCeb: activity.caption_i18n?.ceb || "",
    captionFil: activity.caption_i18n?.fil_PH || "",
  };
}

function empty_activity_draft(): ActivityDraft {
  return {
    key: next_activity_key(),
    id: "",
    file: null,
    existingImageUrl: "",
    title: "",
    caption: "",
    titleCeb: "",
    titleFil: "",
    captionCeb: "",
    captionFil: "",
  };
}

function hide_modal(modal: HTMLElement | null): void {
  if (!modal) return;
  window.bootstrap?.Modal.getInstance(modal)?.hide();
}

function serialize_activities(drafts: ActivityDraft[], formData: FormData): unknown[] {
  const meta: Array<Record<string, unknown>> = [];
  const stamp = Date.now();
  drafts.forEach((draft, index) => {
    const title = draft.title.trim();
    const caption = draft.caption.trim();
    let imageField = "";
    if (draft.file) {
      imageField = `activity_file_${stamp}_${index}_${Math.random().toString(36).slice(2, 8)}`;
      formData.append(imageField, draft.file);
    }
    if (!imageField && !draft.existingImageUrl) {
      if (!title && !caption) return;
      throw new Error(`Activity image ${index + 1}: image is required.`);
    }
    meta.push({
      id: draft.id || null,
      image_field: imageField,
      existing_image_url: draft.existingImageUrl || null,
      title,
      caption,
      title_i18n: { en: title, ceb: draft.titleCeb.trim(), fil_PH: draft.titleFil.trim() },
      caption_i18n: { en: caption, ceb: draft.captionCeb.trim(), fil_PH: draft.captionFil.trim() },
      sort_order: index,
    });
  });
  return meta;
}

const use_company_roadmaps_table = create_table_store<
  RoadmapItem,
  { employment_type: string; is_active: string }
>({
  endpoint: "/admin/api/company-roadmap-list",
  initial_order: "asc",
  initial_filters: { employment_type: "", is_active: "" },
  parse: (data) => {
    const payload = (data ?? {}) as RoadmapListResponse;
    return {
      rows: Array.isArray(payload.roadmaps) ? payload.roadmaps : [],
      total_pages: Number(payload.total_pages) || 1,
    };
  },
});

export function CompanyRoadmapsPanel() {
  const rows = use_company_roadmaps_table((state) => state.rows);
  const totalPages = use_company_roadmaps_table((state) => state.total_pages);
  const page = use_company_roadmaps_table((state) => state.page);
  const perPage = use_company_roadmaps_table((state) => state.per_page);
  const order = use_company_roadmaps_table((state) => state.order);
  const search = use_company_roadmaps_table((state) => state.search);
  const employmentType = use_company_roadmaps_table((state) => state.filters.employment_type);
  const activeFilter = use_company_roadmaps_table((state) => state.filters.is_active);
  const loading = use_company_roadmaps_table((state) => state.loading);
  const failed = use_company_roadmaps_table((state) => state.failed);
  const create_record = use_company_roadmaps_table((state) => state.create);
  const remove_record = use_company_roadmaps_table((state) => state.remove);
  const setPage = use_company_roadmaps_table((state) => state.set_page);
  const setPerPage = use_company_roadmaps_table((state) => state.set_per_page);
  const setOrder = use_company_roadmaps_table((state) => state.set_order);
  const setSearch = use_company_roadmaps_table((state) => state.set_search);
  const setFilter = use_company_roadmaps_table((state) => state.set_filter);
  const [addModalVersion, setAddModalVersion] = useState(0);
  const [addSaving, setAddSaving] = useState(false);

  const addModalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const employmentRef = useRef<HTMLSelectElement>(null);
  const activeRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addDialogRef = useRef<HTMLDivElement>(null);
  const [addFullscreen, setAddFullscreen] = useState(false);

  use_table_url(use_company_roadmaps_table, "roadmaps");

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

  const deleteRoadmap = useCallback((entry: RoadmapItem) => {
    const company = entry.company_name || "";
    const role = entry.role_title || "";
    window.confirmDelete(
      `Are you sure you want to delete <strong>${company}</strong>${role ? ` (${role})` : ""}?`,
      async () => {
        const result = await remove_record(
          { url: `/admin/api/delete-company-roadmap/${entry._id}` },
          { success: "Deleted", failure: "Failed to delete entry", server_error: true },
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
                  placeholder="Search company, role, or period"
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
                  ref={employmentRef}
                  id="employmentTypeFilterSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "170px" }}
                  value={employmentType}
                  onChange={() => {
                    setFilter("employment_type", employmentRef.current?.value || "");
                  }}
                >
                  <option value="">All Employment Types</option>
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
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
                data-bs-target="#addRoadmapModal"
                onMouseDown={() => setAddModalVersion((value) => value + 1)}
              >
                <i className="bi bi-plus-circle" /> Add Roadmap Entry
              </button>
            </div>

            <div className="table-responsive-wrapper">
              <table className="table table-bordered table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Cover</th>
                    <th>Company</th>
                    <th>Role</th>
                    <th>Period</th>
                    <th>Type</th>
                    <th>Activities</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody id="companyRoadmapsTableBody">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        Loading...
                      </td>
                    </tr>
                  ) : failed ? (
                    <tr>
                      <td colSpan={9} className="text-center text-danger">
                        Error loading company roadmap entries
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        No company roadmap entries found
                      </td>
                    </tr>
                  ) : (
                    rows.map((entry, index) => {
                      const cover = entry.cover_image_url || "";
                      const activities = Array.isArray(entry.activities) ? entry.activities : [];
                      const summary = entry.company_name || "-";
                      return (
                        <tr key={entry._id}>
                          <td>{(page - 1) * perPage + index + 1}</td>
                          <td style={{ width: 92 }}>
                            {cover ? (
                              <img
                                src={cover}
                                alt={entry.company_name || ""}
                                onClick={() =>
                                  window.openAdminImagePreview?.(
                                    cover,
                                    entry.company_name || "Company Roadmap"
                                  )
                                }
                                style={{
                                  cursor: "pointer",
                                  width: 64,
                                  height: 48,
                                  objectFit: "cover",
                                  borderRadius: 6,
                                  border: "1px solid #ddd",
                                }}
                              />
                            ) : (
                              <span className="text-muted">No image</span>
                            )}
                          </td>
                          <td>
                            <div
                              className="company-roadmap-summary"
                              style={{
                                maxWidth: 220,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                              title={summary}
                            >
                              {summary}
                            </div>
                          </td>
                          <td>{entry.role_title || "-"}</td>
                          <td>{entry.period || "-"}</td>
                          <td>
                            <span className="badge text-bg-light border">
                              {entry.employment_type || "Experience"}
                            </span>
                          </td>
                          <td>
                            <span className="badge text-bg-info">{activities.length}</span>
                          </td>
                          <td>
                            {entry.is_active === false ? (
                              <span className="badge text-bg-secondary">No</span>
                            ) : (
                              <span className="badge text-bg-success">Yes</span>
                            )}
                          </td>
                          <td>
                            <div className="company-roadmap-actions">
                              <button
                                className="btn btn-sm btn-primary"
                                data-bs-toggle="modal"
                                data-bs-target={`#editRoadmapModal_${page}_${index}`}
                              >
                                <i className="bi bi-pencil" /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger company-roadmap-delete-btn"
                                data-record-id={entry._id}
                                onClick={() => deleteRoadmap(entry)}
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

            <div id="companyRoadmapModals">
              {rows.map((entry, index) => (
                <EditRoadmapModal
                  key={`edit-${entry._id}`}
                  entry={entry}
                  suffix={`_${page}_${index}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        ref={addModalRef}
        className="modal fade"
        id="addRoadmapModal"
        tabIndex={-1}
        aria-hidden="true"
      >
        <div ref={addDialogRef} className="modal-dialog modal-xl">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title me-auto">Add Company Roadmap Entry</h5>
              <div className="d-flex align-items-center gap-1">
                <button
                  type="button"
                  className="btn p-1 preview-header-btn"
                  id="addCompanyRoadmapMaximizeBtn"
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
              <RoadmapForm
                key={`add-${addModalVersion}`}
                mode="add"
                formId="addCompanyRoadmapForm"
                onSavingChange={setAddSaving}
                onSave={async (formData) => {
                  const result = await create_record(
                    { url: "/admin/api/add-company-roadmap", body: formData },
                    {
                      success: "Added",
                      failure: "Failed to add company roadmap entry.",
                      server_error: true,
                    },
                  );
                  window.notify(result.message, result.ok ? "success" : "error");
                  if (!result.ok) return;
                  hide_modal(addModalRef.current);
                  setAddModalVersion((value) => value + 1);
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
                id="addRoadmapBtn"
                form="addCompanyRoadmapForm"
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

function RoadmapForm({
  mode,
  formId,
  entry,
  suffix = "",
  onSave,
  onSavingChange,
}: {
  mode: "add" | "edit";
  formId: string;
  entry?: RoadmapItem;
  suffix?: string;
  onSave: (formData: FormData) => Promise<void>;
  onSavingChange?: (saving: boolean) => void;
}) {
  const [values, setValues] = useState({
    company_name: entry?.company_name || "",
    role_title: entry?.role_title || "",
    period: entry?.period || "",
    employment_type: entry?.employment_type || (mode === "add" ? "Internship" : "Experience"),
    location: entry?.location || "",
    definition: entry?.definition || "",
    summary: entry?.summary || "",
    highlights: (entry?.highlights || []).join("\n"),
    role_title_ceb: entry?.role_title_i18n?.ceb || "",
    role_title_fil: entry?.role_title_i18n?.fil_PH || "",
    definition_ceb: entry?.definition_i18n?.ceb || "",
    definition_fil: entry?.definition_i18n?.fil_PH || "",
    summary_ceb: entry?.summary_i18n?.ceb || "",
    summary_fil: entry?.summary_i18n?.fil_PH || "",
    highlights_ceb: (entry?.highlights_i18n?.ceb || []).join("\n"),
    highlights_fil: (entry?.highlights_i18n?.fil_PH || []).join("\n"),
    accent_color: entry?.accent_color || "#2962ff",
    sort_order: String(Number(entry?.sort_order || 0)),
    is_active: entry?.is_active !== false,
  });
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [activities, setActivities] = useState<ActivityDraft[]>(() =>
    (entry?.activities || []).map(activity_draft_from)
  );
  const [saving, setSaving] = useState(false);

  const change = useCallback((field: keyof typeof values, value: string | boolean) => {
    setValues((current) => ({ ...current, [field]: value }));
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const company = values.company_name.trim();
      const role = values.role_title.trim();
      const period = values.period.trim();
      if (!company || !role || !period) {
        window.notify("Company Name, Role Title, and Period are required.", "error");
        return;
      }
      if (mode === "add" && !coverFile) {
        window.notify("Cover image is required.", "error");
        return;
      }
      if (coverFile && !coverFile.type.startsWith("image/")) {
        window.notify("Please upload a valid cover image.", "error");
        return;
      }

      const formData = new FormData();
      formData.append("company_name", company);
      formData.append("role_title", role);
      formData.append("period", period);
      formData.append("employment_type", values.employment_type);
      formData.append("location", values.location.trim());
      formData.append("definition", values.definition.trim());
      formData.append("summary", values.summary.trim());
      formData.append("highlights", values.highlights);
      formData.append("role_title_ceb", values.role_title_ceb.trim());
      formData.append("role_title_fil", values.role_title_fil.trim());
      formData.append("definition_ceb", values.definition_ceb.trim());
      formData.append("definition_fil", values.definition_fil.trim());
      formData.append("summary_ceb", values.summary_ceb.trim());
      formData.append("summary_fil", values.summary_fil.trim());
      formData.append("highlights_ceb", values.highlights_ceb);
      formData.append("highlights_fil", values.highlights_fil);
      formData.append("accent_color", values.accent_color || "#2962ff");
      formData.append("sort_order", values.sort_order || "0");
      formData.append("is_active", values.is_active ? "true" : "false");
      if (coverFile) formData.append("cover_image_file", coverFile);

      setSaving(true);
      onSavingChange?.(true);
      try {
        formData.append("activities_meta", JSON.stringify(serialize_activities(activities, formData)));
        await onSave(formData);
      } catch (error) {
        console.error(error);
        window.notify(
          error instanceof Error ? error.message : "Failed to save company roadmap entry.",
          "error"
        );
      } finally {
        setSaving(false);
        onSavingChange?.(false);
      }
    },
    [activities, coverFile, mode, onSave, onSavingChange, values]
  );

  return (
    <form id={formId} onSubmit={handleSubmit}>
      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label">Company Name</label>
          <input
            type="text"
            id={`${mode}CompanyName${suffix}`}
            className="form-control"
            value={values.company_name}
            onChange={(event) => change("company_name", event.target.value)}
            required
          />
        </div>
        <div className="col-md-6">
          <label className="form-label">Role Title</label>
          <input
            type="text"
            id={`${mode}RoleTitle${suffix}`}
            className="form-control"
            value={values.role_title}
            onChange={(event) => change("role_title", event.target.value)}
            required
          />
        </div>

        <div className="col-md-4">
          <label className="form-label">Period</label>
          <input
            type="text"
            id={`${mode}Period${suffix}`}
            className="form-control"
            placeholder="2024 - Present"
            value={values.period}
            onChange={(event) => change("period", event.target.value)}
            required
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Employment Type</label>
          <select
            id={`${mode}EmploymentType${suffix}`}
            className="form-select"
            value={values.employment_type}
            onChange={(event) => change("employment_type", event.target.value)}
          >
            {EMPLOYMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Location</label>
          <input
            type="text"
            id={`${mode}Location${suffix}`}
            className="form-control"
            placeholder="Cebu City"
            value={values.location}
            onChange={(event) => change("location", event.target.value)}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label">Definition</label>
          <textarea
            id={`${mode}Definition${suffix}`}
            className="form-control"
            rows={3}
            value={values.definition}
            onChange={(event) => change("definition", event.target.value)}
          />
        </div>
        <div className="col-md-6">
          <label className="form-label">Summary</label>
          <textarea
            id={`${mode}Summary${suffix}`}
            className="form-control"
            rows={3}
            value={values.summary}
            onChange={(event) => change("summary", event.target.value)}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label">Highlights (one per line)</label>
          <textarea
            id={`${mode}Highlights${suffix}`}
            className="form-control"
            rows={4}
            value={values.highlights}
            onChange={(event) => change("highlights", event.target.value)}
          />
        </div>
        <div className="col-12">
          <div className="card border">
            <div className="card-header">
              <strong>Translations (Cebuano / Tagalog)</strong>
            </div>
            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Role Title (Cebuano)</label>
                  <input
                    type="text"
                    id={`${mode}RoleTitleCeb${suffix}`}
                    className="form-control"
                    value={values.role_title_ceb}
                    onChange={(event) => change("role_title_ceb", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Role Title (Tagalog)</label>
                  <input
                    type="text"
                    id={`${mode}RoleTitleFil${suffix}`}
                    className="form-control"
                    value={values.role_title_fil}
                    onChange={(event) => change("role_title_fil", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Definition (Cebuano)</label>
                  <textarea
                    id={`${mode}DefinitionCeb${suffix}`}
                    className="form-control"
                    rows={3}
                    value={values.definition_ceb}
                    onChange={(event) => change("definition_ceb", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Definition (Tagalog)</label>
                  <textarea
                    id={`${mode}DefinitionFil${suffix}`}
                    className="form-control"
                    rows={3}
                    value={values.definition_fil}
                    onChange={(event) => change("definition_fil", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Summary (Cebuano)</label>
                  <textarea
                    id={`${mode}SummaryCeb${suffix}`}
                    className="form-control"
                    rows={3}
                    value={values.summary_ceb}
                    onChange={(event) => change("summary_ceb", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Summary (Tagalog)</label>
                  <textarea
                    id={`${mode}SummaryFil${suffix}`}
                    className="form-control"
                    rows={3}
                    value={values.summary_fil}
                    onChange={(event) => change("summary_fil", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Highlights (Cebuano, one per line)</label>
                  <textarea
                    id={`${mode}HighlightsCeb${suffix}`}
                    className="form-control"
                    rows={4}
                    value={values.highlights_ceb}
                    onChange={(event) => change("highlights_ceb", event.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Highlights (Tagalog, one per line)</label>
                  <textarea
                    id={`${mode}HighlightsFil${suffix}`}
                    className="form-control"
                    rows={4}
                    value={values.highlights_fil}
                    onChange={(event) => change("highlights_fil", event.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <label className="form-label">Accent Color</label>
          <input
            type="color"
            id={`${mode}AccentColor${suffix}`}
            className="form-control form-control-color"
            value={values.accent_color}
            onChange={(event) => change("accent_color", event.target.value)}
          />
        </div>
        <div className="col-md-3">
          <label className="form-label">Sort Order</label>
          <input
            type="number"
            id={`${mode}SortOrder${suffix}`}
            className="form-control"
            value={values.sort_order}
            onChange={(event) => change("sort_order", event.target.value)}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label">
            {mode === "add" ? "Cover Image" : "Replace Cover Image (optional)"}
          </label>
          <input
            type="file"
            id={`${mode}CoverImageFile${suffix}`}
            className="form-control"
            accept="image/*"
            required={mode === "add"}
            onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)}
          />
        </div>
        <div className="col-md-6 d-flex align-items-end">
          <div className="form-check ms-2 mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              id={`${mode}IsActive${suffix}`}
              checked={values.is_active}
              onChange={(event) => change("is_active", event.target.checked)}
            />
            <label className="form-check-label" htmlFor={`${mode}IsActive${suffix}`}>
              Active (show on profile)
            </label>
          </div>
        </div>

        <div className="col-12">
          <div className="card border">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Activity Images</strong>
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => setActivities((drafts) => [...drafts, empty_activity_draft()])}
              >
                <i className="bi bi-plus" /> Add Activity Image
              </button>
            </div>
            <div className="card-body">
              <div id={`${mode}ActivityRows${suffix}`} className="d-grid gap-2">
                {activities.map((draft) => (
                  <div key={draft.key} className="activity-row-card" data-activity-row>
                    <div className="row g-2 align-items-start">
                      <div className="col-md-3">
                        <label className="form-label mb-1">Image</label>
                        {draft.existingImageUrl ? (
                          <div className="mb-2">
                            <img
                              src={draft.existingImageUrl}
                              alt="Activity preview"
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
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key
                                  ? { ...item, file: event.target.files?.[0] ?? null }
                                  : item
                              )
                            )
                          }
                        />
                        <div className="form-text">Upload to add/replace image.</div>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label mb-1">Title</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={draft.title}
                          placeholder="Team Collaboration"
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key ? { ...item, title: event.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-md-5">
                        <label className="form-label mb-1">Caption</label>
                        <textarea
                          className="form-control form-control-sm"
                          rows={3}
                          value={draft.caption}
                          placeholder="Short context about the activity image"
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key ? { ...item, caption: event.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-md-1 d-grid">
                        <label className="form-label mb-1">&nbsp;</label>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          title="Remove activity image"
                          onClick={() =>
                            setActivities((drafts) => drafts.filter((item) => item.key !== draft.key))
                          }
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </div>
                    <div className="row g-2 mt-1">
                      <div className="col-md-6">
                        <label className="form-label mb-1">Title (Cebuano)</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={draft.titleCeb}
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key ? { ...item, titleCeb: event.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label mb-1">Title (Tagalog)</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={draft.titleFil}
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key ? { ...item, titleFil: event.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label mb-1">Caption (Cebuano)</label>
                        <textarea
                          className="form-control form-control-sm"
                          rows={2}
                          value={draft.captionCeb}
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key
                                  ? { ...item, captionCeb: event.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label mb-1">Caption (Tagalog)</label>
                        <textarea
                          className="form-control form-control-sm"
                          rows={2}
                          value={draft.captionFil}
                          onChange={(event) =>
                            setActivities((drafts) =>
                              drafts.map((item) =>
                                item.key === draft.key
                                  ? { ...item, captionFil: event.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <button type="submit" hidden disabled={saving}>
        Save
      </button>
    </form>
  );
}

function EditRoadmapModal({ entry, suffix }: { entry: RoadmapItem; suffix: string }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const formId = `editRoadmapForm${suffix}`;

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
      id={`editRoadmapModal${suffix}`}
      tabIndex={-1}
      aria-hidden="true"
    >
      <div ref={dialogRef} className="modal-dialog modal-xl">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto">Edit Company Roadmap Entry</h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn edit-maximize-btn"
                data-target-modal={`editRoadmapModal${suffix}`}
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
            <RoadmapForm
              mode="edit"
              formId={formId}
              entry={entry}
              suffix={suffix}
              onSavingChange={setSaving}
                              onSave={async (formData) => {
                  const result = await use_company_roadmaps_table.getState().update(
                    { url: `/admin/api/update-company-roadmap/${entry._id}`, body: formData },
                    {
                      success: "Updated",
                      failure: "Failed to update company roadmap entry.",
                      server_error: true,
                    },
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
              id={`editRoadmapBtn_${entry._id}`}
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

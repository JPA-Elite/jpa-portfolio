"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { create_table_store } from "@/stores/table-store";
import { use_table_url } from "@/stores/use-table-url";

interface LocalizedText {
  en: string;
  ceb: string;
  fr: string;
  fil_PH: string;
}

interface ProjectSlide {
  id?: string;
  image_url?: string;
  title?: LocalizedText | string;
  description?: LocalizedText | string;
}

interface KeyProjectItem {
  _id: string;
  title?: LocalizedText;
  description?: LocalizedText;
  stack?: string;
  status?: string;
  image_url?: string;
  demo_url?: string;
  repo_url?: string;
  sort_order?: number;
  is_active?: boolean;
  slides?: ProjectSlide[];
}

interface KeyProjectListResponse {
  projects?: KeyProjectItem[];
  total_pages?: number;
}

interface SlideDraft {
  key: string;
  id: string;
  title: string;
  description: string;
  file: File | null;
  existingImageUrl: string;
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
const STATUS_OPTIONS: Array<[string, string]> = [
  ["shipped", "Shipped"],
  ["building", "Building"],
  ["planned", "Planned"],
];

let slide_key_counter = 0;

function next_slide_key(): string {
  slide_key_counter += 1;
  return `slide-${slide_key_counter}`;
}

function localized(value?: LocalizedText | string): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.en || "";
}

function slide_drafts_from(item: KeyProjectItem): SlideDraft[] {
  return (Array.isArray(item.slides) ? item.slides : []).map((slide) => ({
    key: next_slide_key(),
    id: String(slide.id || ""),
    title: localized(slide.title),
    description: localized(slide.description),
    file: null,
    existingImageUrl: String(slide.image_url || ""),
  }));
}

function empty_draft(): SlideDraft {
  return {
    key: next_slide_key(),
    id: "",
    title: "",
    description: "",
    file: null,
    existingImageUrl: "",
  };
}

function hide_modal(modal: HTMLElement | null): void {
  if (!modal) return;
  window.bootstrap?.Modal.getInstance(modal)?.hide();
}

function build_slides_meta(drafts: SlideDraft[], formData: FormData): unknown[] {
  const meta: Array<Record<string, unknown>> = [];
  const stamp = Date.now();
  drafts.forEach((draft, index) => {
    const title = draft.title.trim();
    const description = draft.description.trim();
    let imageField = "";
    if (draft.file) {
      imageField = `slide_file_${stamp}_${index}_${Math.random().toString(36).slice(2, 8)}`;
      formData.append(imageField, draft.file);
    }
    if (!imageField && !draft.existingImageUrl) {
      if (!title && !description) return;
      throw new Error(`Slide ${index + 1}: image is required.`);
    }
    meta.push({
      id: draft.id || null,
      image_field: imageField,
      existing_image_url: draft.existingImageUrl || null,
      title,
      description,
      sort_order: index,
    });
  });
  return meta;
}

function status_color(status?: string): string {
  if (status === "shipped") return "success";
  if (status === "building") return "warning";
  return "secondary";
}

function status_label(status?: string): string {
  if (status === "shipped") return "Shipped";
  if (status === "building") return "Building";
  return "Planned";
}

const use_key_projects_table = create_table_store<
  KeyProjectItem,
  { status: string; is_active: string }
>({
  endpoint: "/admin/api/key-project-list",
  initial_order: "asc",
  initial_filters: { status: "", is_active: "" },
  parse: (data) => {
    const payload = (data ?? {}) as KeyProjectListResponse;
    return {
      rows: Array.isArray(payload.projects) ? payload.projects : [],
      total_pages: Number(payload.total_pages) || 1,
    };
  },
});

export function KeyProjectsPanel() {
  const rows = use_key_projects_table((state) => state.rows);
  const totalPages = use_key_projects_table((state) => state.total_pages);
  const page = use_key_projects_table((state) => state.page);
  const perPage = use_key_projects_table((state) => state.per_page);
  const order = use_key_projects_table((state) => state.order);
  const search = use_key_projects_table((state) => state.search);
  const statusFilter = use_key_projects_table((state) => state.filters.status);
  const activeFilter = use_key_projects_table((state) => state.filters.is_active);
  const loading = use_key_projects_table((state) => state.loading);
  const failed = use_key_projects_table((state) => state.failed);
  const create_record = use_key_projects_table((state) => state.create);
  const remove_record = use_key_projects_table((state) => state.remove);
  const setPage = use_key_projects_table((state) => state.set_page);
  const setPerPage = use_key_projects_table((state) => state.set_per_page);
  const setOrder = use_key_projects_table((state) => state.set_order);
  const setSearch = use_key_projects_table((state) => state.set_search);
  const setFilter = use_key_projects_table((state) => state.set_filter);
  const [addSlides, setAddSlides] = useState<SlideDraft[]>([]);
  const [addFullscreen, setAddFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  const addModalRef = useRef<HTMLDivElement>(null);
  const addDialogRef = useRef<HTMLDivElement>(null);
  const addFormRef = useRef<HTMLFormElement>(null);
  const addImageRef = useRef<HTMLInputElement>(null);
  const addStackRef = useRef<HTMLInputElement>(null);
  const addStatusRef = useRef<HTMLSelectElement>(null);
  const addSortRef = useRef<HTMLInputElement>(null);
  const addTitleEnRef = useRef<HTMLInputElement>(null);
  const addTitleCebRef = useRef<HTMLInputElement>(null);
  const addTitleFrRef = useRef<HTMLInputElement>(null);
  const addTitleFilRef = useRef<HTMLInputElement>(null);
  const addDescEnRef = useRef<HTMLTextAreaElement>(null);
  const addDescCebRef = useRef<HTMLTextAreaElement>(null);
  const addDescFrRef = useRef<HTMLTextAreaElement>(null);
  const addDescFilRef = useRef<HTMLTextAreaElement>(null);
  const addDemoRef = useRef<HTMLInputElement>(null);
  const addRepoRef = useRef<HTMLInputElement>(null);
  const addActiveRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const statusRef = useRef<HTMLSelectElement>(null);
  const activeRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  use_table_url(use_key_projects_table, "key_projects");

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

  const addKeyProject = useCallback(async () => {
    const imageFile = addImageRef.current?.files?.[0];
    if (!imageFile) {
      window.notify("Image is required.", "warning");
      return;
    }

    const titles: LocalizedText = {
      en: addTitleEnRef.current?.value.trim() ?? "",
      ceb: addTitleCebRef.current?.value.trim() ?? "",
      fr: addTitleFrRef.current?.value.trim() ?? "",
      fil_PH: addTitleFilRef.current?.value.trim() ?? "",
    };
    const descriptions: LocalizedText = {
      en: addDescEnRef.current?.value.trim() ?? "",
      ceb: addDescCebRef.current?.value.trim() ?? "",
      fr: addDescFrRef.current?.value.trim() ?? "",
      fil_PH: addDescFilRef.current?.value.trim() ?? "",
    };

    const button = addButtonRef.current;
    if (button) button.disabled = true;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("title", JSON.stringify(titles));
      formData.append("description", JSON.stringify(descriptions));
      formData.append("image_file", imageFile);
      formData.append("stack", addStackRef.current?.value.trim() ?? "");
      formData.append("status", addStatusRef.current?.value || "shipped");
      formData.append("sort_order", addSortRef.current?.value || "0");
      formData.append("demo_url", addDemoRef.current?.value.trim() ?? "");
      formData.append("repo_url", addRepoRef.current?.value.trim() ?? "");
      formData.append("is_active", addActiveRef.current?.checked ? "true" : "false");
      formData.append("slides_meta", JSON.stringify(build_slides_meta(addSlides, formData)));

      const result = await create_record(
        { url: "/admin/api/add-key-project", body: formData },
        { success: "Added", failure: "Failed to add project", server_error: true },
      );
      window.notify(result.message, result.ok ? "success" : "error");
      if (!result.ok) return;

      hide_modal(addModalRef.current);
      addFormRef.current?.reset();
      setAddSlides([]);
    } catch (error) {
      console.error(error);
      window.notify(error instanceof Error ? error.message : "Failed to add key project", "error");
    } finally {
      setSaving(false);
      if (button) button.disabled = false;
    }
  }, [addSlides, create_record]);

  const deleteProject = useCallback((id: string, title: string) => {
    window.confirmDelete(`Are you sure you want to delete <strong>${title}</strong>?`, async () => {
      const result = await remove_record(
        { url: `/admin/api/delete-key-project/${id}` },
        { success: "Deleted", failure: "Failed to delete project", server_error: true },
      );
      window.notify(result.message, result.ok ? "success" : "error");
    });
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
                  placeholder="Search projects, stack, or status"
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
                  ref={statusRef}
                  id="statusFilterSelect"
                  className="form-select form-select-sm admin-table-filter-select"
                  style={{ width: "150px" }}
                  value={statusFilter}
                  onChange={() => {
                    setFilter("status", statusRef.current?.value || "");
                  }}
                >
                  <option value="">All Status</option>
                  {STATUS_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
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
                data-bs-target="#addProjectModal"
                onMouseDown={() => {
                  addFormRef.current?.reset();
                  setAddSlides([]);
                }}
              >
                <i className="bi bi-plus-circle" /> Add Project
              </button>
            </div>

            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Preview</th>
                    <th>Title</th>
                    <th>Stack</th>
                    <th>Status</th>
                    <th>Slides</th>
                    <th>Sort</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody id="keyProjectsTableBody">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        Loading...
                      </td>
                    </tr>
                  ) : failed ? (
                    <tr>
                      <td colSpan={9} className="text-center text-danger">
                        Error loading key projects
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center">
                        No key projects found
                      </td>
                    </tr>
                  ) : (
                    rows.map((project, index) => {
                      const title = project.title?.en || "Untitled";
                      const image = project.image_url || "";
                      const slides = Array.isArray(project.slides) ? project.slides : [];
                      const slideCount = slides.length + (project.image_url ? 1 : 0);
                      return (
                        <tr key={project._id}>
                          <td>{(page - 1) * perPage + index + 1}</td>
                          <td style={{ width: 90 }}>
                            {image ? (
                              <img
                                src={image}
                                alt={title}
                                onClick={() => window.openAdminImagePreview?.(image, title)}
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
                              style={{
                                maxWidth: 220,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                              title={title}
                            >
                              {title}
                            </div>
                          </td>
                          <td>
                            <div
                              style={{
                                maxWidth: 170,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                              title={project.stack || ""}
                            >
                              {project.stack || "-"}
                            </div>
                          </td>
                          <td>
                            <span className={`badge text-bg-${status_color(project.status)}`}>
                              {status_label(project.status)}
                            </span>
                          </td>
                          <td>
                            <span className="badge text-bg-info">{slideCount}</span>
                          </td>
                          <td>{Number(project.sort_order || 0)}</td>
                          <td>
                            {project.is_active === false ? (
                              <span className="badge text-bg-secondary">No</span>
                            ) : (
                              <span className="badge text-bg-success">Yes</span>
                            )}
                          </td>
                          <td>
                            <div className="kp-admin-actions">
                              <button
                                className="btn btn-sm btn-primary me-1"
                                data-bs-toggle="modal"
                                data-bs-target={`#editProjectModal_${page}_${index}`}
                              >
                                <i className="bi bi-pencil" /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger key-project-delete-btn"
                                data-record-id={project._id}
                                data-title={title}
                                onClick={() => deleteProject(project._id, title)}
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

            <div id="keyProjectModals">
              {rows.map((item, index) => (
                <EditProjectModal
                  key={`edit-${item._id}`}
                  item={item}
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
        id="addProjectModal"
        tabIndex={-1}
        aria-hidden="true"
      >
        <div ref={addDialogRef} className="modal-dialog modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title me-auto">Add Key Project</h5>
              <div className="d-flex align-items-center gap-1">
                <button
                  type="button"
                  className="btn p-1 preview-header-btn"
                  id="addKeyProjectMaximizeBtn"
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
              <form ref={addFormRef} id="addKeyProjectForm">
                <div className="row g-3">
                  <div className="col-12">
                    <label className="form-label">
                      Image <span className="text-danger">*</span>
                    </label>
                    <input ref={addImageRef} type="file" id="addImageFile" className="form-control" accept="image/*" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Stack / Tech</label>
                    <input ref={addStackRef} type="text" id="addStack" className="form-control" placeholder="Angular • Laravel" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Status</label>
                    <select ref={addStatusRef} id="addStatus" className="form-select" defaultValue="shipped">
                      {STATUS_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Sort Order</label>
                    <input ref={addSortRef} type="number" id="addSortOrder" className="form-control" defaultValue={0} />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Title (EN)</label>
                    <input ref={addTitleEnRef} type="text" id="addTitleEn" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Ceb)</label>
                    <input ref={addTitleCebRef} type="text" id="addTitleCeb" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Fr)</label>
                    <input ref={addTitleFrRef} type="text" id="addTitleFr" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Fil)</label>
                    <input ref={addTitleFilRef} type="text" id="addTitleFil" className="form-control" required />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Description (EN)</label>
                    <textarea ref={addDescEnRef} id="addDescEn" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Ceb)</label>
                    <textarea ref={addDescCebRef} id="addDescCeb" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Fr)</label>
                    <textarea ref={addDescFrRef} id="addDescFr" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Fil)</label>
                    <textarea ref={addDescFilRef} id="addDescFil" className="form-control" rows={2} required />
                  </div>

                  <div className="col-12">
                    <div className="card border">
                      <div className="card-header d-flex justify-content-between align-items-center">
                        <strong>Additional Slides (for modal arrows)</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setAddSlides((drafts) => [...drafts, empty_draft()])}
                        >
                          <i className="bi bi-plus" /> Add Slide
                        </button>
                      </div>
                      <div className="card-body">
                        <p className="text-muted small mb-2">
                          Cover image is included automatically as the first slide. Add more images
                          with title and description for the project modal.
                        </p>
                        <SlideRowsEditor drafts={addSlides} onChange={setAddSlides} />
                      </div>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Demo URL</label>
                    <input ref={addDemoRef} type="url" id="addDemoUrl" className="form-control" placeholder="https://..." />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Repo URL</label>
                    <input ref={addRepoRef} type="url" id="addRepoUrl" className="form-control" placeholder="https://..." />
                  </div>
                  <div className="col-12 form-check mt-2 ms-2">
                    <input ref={addActiveRef} className="form-check-input" type="checkbox" id="addIsActive" defaultChecked />
                    <label className="form-check-label" htmlFor="addIsActive">
                      Active (show on profile)
                    </label>
                  </div>
                </div>
              </form>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                Cancel
              </button>
              <button ref={addButtonRef} type="button" className="btn btn-success" id="addProjectBtn" onClick={addKeyProject} disabled={saving}>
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

function SlideRowsEditor({
  drafts,
  onChange,
}: {
  drafts: SlideDraft[];
  onChange: (drafts: SlideDraft[]) => void;
}) {
  const update = useCallback(
    (key: string, patch: Partial<SlideDraft>) => {
      onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
    },
    [drafts, onChange]
  );

  if (drafts.length === 0) return <div className="d-grid gap-2" />;

  return (
    <div className="d-grid gap-2">
      {drafts.map((draft) => (
        <div
          key={draft.key}
          className="project-slide-row border rounded p-2"
          data-slide-row
          data-slide-id={draft.id}
          data-existing-image-url={draft.existingImageUrl}
        >
          <div className="row g-2 align-items-start">
            <div className="col-md-3">
              <label className="form-label mb-1">Slide Image</label>
              {draft.existingImageUrl ? (
                <div className="mb-1">
                  <img
                    src={draft.existingImageUrl}
                    alt="Slide preview"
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
                  update(draft.key, { file: event.target.files?.[0] ?? null })
                }
              />
              <div className="form-text">Upload to add/replace this slide image.</div>
            </div>
            <div className="col-md-3">
              <label className="form-label mb-1">Slide Title</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={draft.title}
                placeholder="Overview"
                onChange={(event) => update(draft.key, { title: event.target.value })}
              />
            </div>
            <div className="col-md-5">
              <label className="form-label mb-1">Slide Description</label>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                value={draft.description}
                placeholder="What this screenshot shows..."
                onChange={(event) => update(draft.key, { description: event.target.value })}
              />
            </div>
            <div className="col-md-1 d-grid">
              <label className="form-label mb-1">&nbsp;</label>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                title="Remove slide"
                onClick={() => onChange(drafts.filter((item) => item.key !== draft.key))}
              >
                <i className="bi bi-trash" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EditProjectModal({ item, suffix }: { item: KeyProjectItem; suffix: string }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const stackRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLSelectElement>(null);
  const sortRef = useRef<HTMLInputElement>(null);
  const titleEnRef = useRef<HTMLInputElement>(null);
  const titleCebRef = useRef<HTMLInputElement>(null);
  const titleFrRef = useRef<HTMLInputElement>(null);
  const titleFilRef = useRef<HTMLInputElement>(null);
  const descEnRef = useRef<HTMLTextAreaElement>(null);
  const descCebRef = useRef<HTMLTextAreaElement>(null);
  const descFrRef = useRef<HTMLTextAreaElement>(null);
  const descFilRef = useRef<HTMLTextAreaElement>(null);
  const demoRef = useRef<HTMLInputElement>(null);
  const repoRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef<HTMLInputElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const [slides, setSlides] = useState<SlideDraft[]>(() => slide_drafts_from(item));
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleFullscreen = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.classList.toggle("modal-fullscreen");
    const isFull = dialog.classList.contains("modal-fullscreen");
    const body = dialog.querySelector(".modal-body") as HTMLElement | null;
    if (body) body.style.maxHeight = isFull ? "calc(100vh - 120px)" : "";
    setFullscreen(isFull);
  }, []);

  const save = useCallback(async () => {
    const titles: LocalizedText = {
      en: titleEnRef.current?.value.trim() ?? "",
      ceb: titleCebRef.current?.value.trim() ?? "",
      fr: titleFrRef.current?.value.trim() ?? "",
      fil_PH: titleFilRef.current?.value.trim() ?? "",
    };
    const descriptions: LocalizedText = {
      en: descEnRef.current?.value.trim() ?? "",
      ceb: descCebRef.current?.value.trim() ?? "",
      fr: descFrRef.current?.value.trim() ?? "",
      fil_PH: descFilRef.current?.value.trim() ?? "",
    };

    const button = saveButtonRef.current;
    if (button) button.disabled = true;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("title", JSON.stringify(titles));
      formData.append("description", JSON.stringify(descriptions));
      const imageFile = imageRef.current?.files?.[0];
      if (imageFile) formData.append("image_file", imageFile);
      formData.append("stack", stackRef.current?.value.trim() ?? "");
      formData.append("status", statusRef.current?.value || "shipped");
      formData.append("sort_order", sortRef.current?.value || "0");
      formData.append("demo_url", demoRef.current?.value.trim() ?? "");
      formData.append("repo_url", repoRef.current?.value.trim() ?? "");
      formData.append("is_active", activeRef.current?.checked ? "true" : "false");
      formData.append("slides_meta", JSON.stringify(build_slides_meta(slides, formData)));

      const result = await use_key_projects_table.getState().update(
        { url: `/admin/api/update-key-project/${item._id}`, body: formData },
        { success: "Updated", failure: "Failed to update project", server_error: true },
      );
      window.notify(result.message, result.ok ? "success" : "error");
      if (!result.ok) return;

      hide_modal(modalRef.current);
    } catch (error) {
      console.error(error);
      window.notify(error instanceof Error ? error.message : "Failed to update key project", "error");
    } finally {
      setSaving(false);
      if (button) button.disabled = false;
    }
  }, [item._id, slides]);

  const modalId = `editProjectModal${suffix}`;
  const title = item.title || { en: "", ceb: "", fr: "", fil_PH: "" };
  const description = item.description || { en: "", ceb: "", fr: "", fil_PH: "" };

  return (
    <div ref={modalRef} className="modal fade" id={modalId} tabIndex={-1} aria-hidden="true">
      <div ref={dialogRef} className="modal-dialog modal-lg">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto">Edit Key Project</h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn edit-maximize-btn"
                data-target-modal={modalId}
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
            <form id={`editProjectForm${suffix}`}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">Replace Image (optional)</label>
                  <input ref={imageRef} type="file" id={`editImageFile${suffix}`} className="form-control" accept="image/*" />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Stack / Tech</label>
                  <input ref={stackRef} type="text" id={`editStack${suffix}`} className="form-control" defaultValue={item.stack || ""} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Status</label>
                  <select ref={statusRef} id={`editStatus${suffix}`} className="form-select" defaultValue={item.status || "shipped"}>
                    {STATUS_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Sort Order</label>
                  <input ref={sortRef} type="number" id={`editSortOrder${suffix}`} className="form-control" defaultValue={Number(item.sort_order || 0)} />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Title (EN)</label>
                  <input ref={titleEnRef} type="text" id={`editTitleEn${suffix}`} className="form-control" defaultValue={title.en || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Title (Ceb)</label>
                  <input ref={titleCebRef} type="text" id={`editTitleCeb${suffix}`} className="form-control" defaultValue={title.ceb || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Title (Fr)</label>
                  <input ref={titleFrRef} type="text" id={`editTitleFr${suffix}`} className="form-control" defaultValue={title.fr || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Title (Fil)</label>
                  <input ref={titleFilRef} type="text" id={`editTitleFil${suffix}`} className="form-control" defaultValue={title.fil_PH || ""} />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Description (EN)</label>
                  <textarea ref={descEnRef} id={`editDescEn${suffix}`} className="form-control" rows={2} defaultValue={description.en || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Description (Ceb)</label>
                  <textarea ref={descCebRef} id={`editDescCeb${suffix}`} className="form-control" rows={2} defaultValue={description.ceb || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Description (Fr)</label>
                  <textarea ref={descFrRef} id={`editDescFr${suffix}`} className="form-control" rows={2} defaultValue={description.fr || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Description (Fil)</label>
                  <textarea ref={descFilRef} id={`editDescFil${suffix}`} className="form-control" rows={2} defaultValue={description.fil_PH || ""} />
                </div>

                <div className="col-12">
                  <div className="card border">
                    <div className="card-header d-flex justify-content-between align-items-center">
                      <strong>Additional Slides (for modal arrows)</strong>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => setSlides((drafts) => [...drafts, empty_draft()])}
                      >
                        <i className="bi bi-plus" /> Add Slide
                      </button>
                    </div>
                    <div className="card-body">
                      <p className="text-muted small mb-2">
                        Cover image is included automatically as the first slide. Add/replace extra slides here.
                      </p>
                      <SlideRowsEditor drafts={slides} onChange={setSlides} />
                    </div>
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Demo URL</label>
                  <input ref={demoRef} type="url" id={`editDemoUrl${suffix}`} className="form-control" defaultValue={item.demo_url || ""} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Repo URL</label>
                  <input ref={repoRef} type="url" id={`editRepoUrl${suffix}`} className="form-control" defaultValue={item.repo_url || ""} />
                </div>

                <div className="col-12 form-check mt-2 ms-2">
                  <input ref={activeRef} className="form-check-input" type="checkbox" id={`editIsActive${suffix}`} defaultChecked={item.is_active !== false} />
                  <label className="form-check-label" htmlFor={`editIsActive${suffix}`}>
                    Active (show on profile)
                  </label>
                </div>
              </div>
            </form>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
              Cancel
            </button>
            <button ref={saveButtonRef} type="button" className="btn btn-primary" id={`editProjectBtn_${item._id}`} onClick={save} disabled={saving}>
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

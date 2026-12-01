"use client";

import { DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { create_table_store } from "@/stores/table-store";
import { use_table_url } from "@/stores/use-table-url";

interface LocalizedText {
  en: string;
  ceb: string;
  fr: string;
  fil_PH: string;
}

interface GalleryItem {
  _id: string;
  title: LocalizedText;
  description: LocalizedText;
  tags?: string[];
  image_url?: string;
}

interface GalleryListResponse {
  gallery?: GalleryItem[];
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
    openAdminImagePreview?: (url: string, title?: string) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20, 50];
const DROP_ZONE_PROMPT = "Drag & Drop image here, or click to select";

function emptyText(): LocalizedText {
  return { en: "", ceb: "", fr: "", fil_PH: "" };
}

function validateTags(tags: string[]): string | null {
  if (!tags.length) return "At least one tag is required.";
  const invalid = tags.filter((tag) => !/^[a-zA-Z0-9 _-]+$/.test(tag));
  if (invalid.length > 0) {
    return `Invalid tag(s): ${invalid.join(", ")}. Allowed: letters, numbers, spaces, dashes, underscores.`;
  }
  return null;
}

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function hide_modal(modal: HTMLElement | null): void {
  if (!modal) return;
  window.bootstrap?.Modal.getInstance(modal)?.hide();
}

const use_gallery_table = create_table_store<GalleryItem>({
  endpoint: "/admin/api/gallery-list",
  parse: (data) => {
    const payload = (data ?? {}) as GalleryListResponse;
    return {
      rows: Array.isArray(payload.gallery) ? payload.gallery : [],
      total_pages: Number(payload.total_pages) || 1,
    };
  },
});

export function GalleryPanel() {
  const rows = use_gallery_table((state) => state.rows);
  const totalPages = use_gallery_table((state) => state.total_pages);
  const page = use_gallery_table((state) => state.page);
  const perPage = use_gallery_table((state) => state.per_page);
  const order = use_gallery_table((state) => state.order);
  const search = use_gallery_table((state) => state.search);
  const loading = use_gallery_table((state) => state.loading);
  const failed = use_gallery_table((state) => state.failed);
  const create_record = use_gallery_table((state) => state.create);
  const remove_record = use_gallery_table((state) => state.remove);
  const setPage = use_gallery_table((state) => state.set_page);
  const setPerPage = use_gallery_table((state) => state.set_per_page);
  const setOrder = use_gallery_table((state) => state.set_order);
  const setSearch = use_gallery_table((state) => state.set_search);
  const [addFileName, setAddFileName] = useState(DROP_ZONE_PROMPT);
  const [addFullscreen, setAddFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  const addModalRef = useRef<HTMLDivElement>(null);
  const addDialogRef = useRef<HTMLDivElement>(null);
  const addFormRef = useRef<HTMLFormElement>(null);
  const addTitleEnRef = useRef<HTMLInputElement>(null);
  const addTitleCebRef = useRef<HTMLInputElement>(null);
  const addTitleFrRef = useRef<HTMLInputElement>(null);
  const addTitleFilRef = useRef<HTMLInputElement>(null);
  const addDescriptionEnRef = useRef<HTMLInputElement>(null);
  const addDescriptionCebRef = useRef<HTMLInputElement>(null);
  const addDescriptionFrRef = useRef<HTMLInputElement>(null);
  const addDescriptionFilRef = useRef<HTMLInputElement>(null);
  const addTagsRef = useRef<HTMLInputElement>(null);
  const addImageFileRef = useRef<HTMLInputElement>(null);
  const addImageFileMobileRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  use_table_url(use_gallery_table, "gallery");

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

  const handleAddFileChange = useCallback(() => {
    const file = addImageFileRef.current?.files?.[0];
    setAddFileName(file ? file.name : DROP_ZONE_PROMPT);
  }, []);

  const handleAddDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const files = event.dataTransfer.files;
      const input = addImageFileRef.current;
      if (!input || files.length === 0) return;
      const transfer = new DataTransfer();
      transfer.items.add(files[0]);
      input.files = transfer.files;
      setAddFileName(files[0].name);
    },
    []
  );

  const resetAddForm = useCallback(() => {
    addFormRef.current?.reset();
    setAddFileName(DROP_ZONE_PROMPT);
  }, []);

  const addGallery = useCallback(async () => {
    const titles: LocalizedText = {
      en: addTitleEnRef.current?.value.trim() ?? "",
      ceb: addTitleCebRef.current?.value.trim() ?? "",
      fr: addTitleFrRef.current?.value.trim() ?? "",
      fil_PH: addTitleFilRef.current?.value.trim() ?? "",
    };
    const descriptions: LocalizedText = {
      en: addDescriptionEnRef.current?.value.trim() ?? "",
      ceb: addDescriptionCebRef.current?.value.trim() ?? "",
      fr: addDescriptionFrRef.current?.value.trim() ?? "",
      fil_PH: addDescriptionFilRef.current?.value.trim() ?? "",
    };
    const imageFile = addImageFileRef.current?.files?.[0] || addImageFileMobileRef.current?.files?.[0];
    const tags = parseTags(addTagsRef.current?.value ?? "");

    const required =
      titles.en && titles.ceb && titles.fr && titles.fil_PH &&
      descriptions.en && descriptions.ceb && descriptions.fr && descriptions.fil_PH;

    if (!required || !imageFile) {
      window.notify("All titles, descriptions, and a gallery file are required.", "warning");
      return;
    }
    if (!imageFile.type.startsWith("image/")) {
      window.notify("Please upload a valid image file.", "warning");
      return;
    }
    const tagError = validateTags(tags);
    if (tagError) {
      window.notify(tagError, "warning");
      return;
    }

    const button = addButtonRef.current;
    if (button) button.disabled = true;
    setSaving(true);
    const formData = new FormData();
    formData.append("title", JSON.stringify(titles));
    formData.append("description", JSON.stringify(descriptions));
    formData.append("tags", JSON.stringify(tags));
    formData.append("image_file", imageFile);

    try {
      const result = await create_record(
        { url: "/admin/api/add-gallery", body: formData },
        { success: "Gallery added.", failure: "Failed to add gallery." },
      );
      window.notify(result.message, result.ok ? "success" : "error");
      if (result.ok) hide_modal(addModalRef.current);
    } catch (error) {
      console.error(error);
      window.notify("Error adding gallery.", "error");
    } finally {
      setSaving(false);
      if (button) button.disabled = false;
    }
  }, [create_record]);

  const deleteGallery = useCallback((id: string, title: string) => {
    window.confirmDelete(`Are you sure you want to delete <strong>${title}</strong>?`, async () => {
      const result = await remove_record(
        { url: `/admin/api/delete-gallery/${id}` },
        { success: "Gallery deleted.", failure: "Failed to delete gallery." },
      );
      window.notify(result.message, result.ok ? "success" : "error");
    });
  }, [remove_record]);

  const playPreview = useCallback((url: string) => {
    window.openAdminImagePreview?.(url, "Gallery Image");
  }, []);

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
        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 admin-table-toolbar">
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
                      placeholder="Search title, description, or tags"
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
                        setOrder(orderRef.current?.value || "desc");
                        setPage(1);
                      }}
                    >
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                  </div>
                  <div className="admin-table-action">
                    <button
                      className="btn btn-success"
                      data-bs-toggle="modal"
                      data-bs-target="#addGalleryModal"
                      onMouseDown={resetAddForm}
                    >
                      <i className="bi bi-plus-circle" /> Add Gallery
                    </button>
                  </div>

                  <div
                    ref={addModalRef}
                    className="modal fade"
                    id="addGalleryModal"
                    tabIndex={-1}
                    aria-labelledby="addGalleryModalLabel"
                    aria-hidden="true"
                  >
                    <div ref={addDialogRef} className="modal-dialog">
                      <div className="modal-content">
                        <div className="modal-header">
                          <h5 className="modal-title me-auto">Add New Gallery</h5>
                          <div className="d-flex align-items-center gap-1">
                            <button
                              type="button"
                              className="btn p-1 preview-header-btn"
                              id="addGalleryMaximizeBtn"
                              aria-label="Maximize"
                              title="Maximize"
                              onClick={toggleAddFullscreen}
                            >
                              <i
                                className={
                                  addFullscreen
                                    ? "bi bi-fullscreen-exit"
                                    : "bi bi-arrows-fullscreen"
                                }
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
                          <form ref={addFormRef} id="addGalleryForm">
                            <div className="card mb-3">
                              <div className="card-header">
                                <h3 className="card-title">Titles (Multi-language)</h3>
                              </div>
                              <div className="card-body">
                                <div className="row">
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Title (EN) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addTitleEnRef} type="text" className="form-control" id="addTitle" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Title (Ceb) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addTitleCebRef} type="text" className="form-control" id="addTitleCeb" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Title (Fr) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addTitleFrRef} type="text" className="form-control" id="addTitleFr" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Title (Fil) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addTitleFilRef} type="text" className="form-control" id="addTitleFil" required />
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="card mb-3">
                              <div className="card-header">
                                <h3 className="card-title">Descriptions (Multi-language)</h3>
                              </div>
                              <div className="card-body">
                                <div className="row">
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Description (EN) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addDescriptionEnRef} type="text" className="form-control" id="addDescription" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Description (Ceb) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addDescriptionCebRef} type="text" className="form-control" id="addDescriptionCeb" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Description (Fr) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addDescriptionFrRef} type="text" className="form-control" id="addDescriptionFr" required />
                                  </div>
                                  <div className="col-md-6 mb-3">
                                    <label className="form-label">
                                      Description (Fil) <span className="text-danger">*</span>
                                    </label>
                                    <input ref={addDescriptionFilRef} type="text" className="form-control" id="addDescriptionFil" required />
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="mb-3 d-none d-md-block">
                              <label className="form-label">
                                Image File <span className="text-danger">*</span>
                              </label>
                              <div
                                id="addDropZone"
                                className="dropzone"
                                onClick={() => addImageFileRef.current?.click()}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={handleAddDrop}
                              >
                                <p>{addFileName}</p>
                                <input
                                  ref={addImageFileRef}
                                  type="file"
                                  id="addImageFile"
                                  accept="image/*"
                                  hidden
                                  required
                                  onChange={handleAddFileChange}
                                />
                              </div>
                            </div>
                            <div className="mb-3 d-md-none">
                              <label className="form-label">
                                Image File <span className="text-danger">*</span>
                              </label>
                              <input
                                ref={addImageFileMobileRef}
                                type="file"
                                className="form-control"
                                id="addImageFileMobile"
                                accept="image/*"
                                required
                              />
                            </div>
                            <div className="mb-3">
                              <label className="form-label">
                                Gallery Tags <span className="text-danger">*</span>
                              </label>
                              <input
                                ref={addTagsRef}
                                type="text"
                                className="form-control"
                                id="addTags"
                                placeholder="Comma-separated tags"
                              />
                            </div>
                          </form>
                        </div>
                        <div className="modal-footer">
                          <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                            Cancel
                          </button>
                          <button
                            ref={addButtonRef}
                            type="button"
                            className="btn btn-success"
                            id="addGalleryBtn"
                            onClick={addGallery}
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
                              "Save"
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="table-responsive-wrapper">
                  <table className="table table-bordered table-hover">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>Title</th>
                        <th>Description</th>
                        <th>Image</th>
                        <th>Tags</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody id="galleryTableBody">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      ) : failed ? (
                        <tr>
                          <td colSpan={6} className="text-center text-danger">
                            Error loading data
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center">
                            No gallery found
                          </td>
                        </tr>
                      ) : (
                        rows.map((item, index) => {
                          const title = item.title?.en || "";
                          const description = item.description?.en || "";
                          const tags = (item.tags || []).join(", ");
                          return (
                            <tr key={item._id}>
                              <td>{(page - 1) * perPage + (index + 1)}</td>
                              <td>
                                <div
                                  style={{
                                    maxWidth: 200,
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
                                    maxWidth: 200,
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                  title={description}
                                >
                                  {description}
                                </div>
                              </td>
                              <td>
                                <img
                                  src={item.image_url || ""}
                                  onClick={() => playPreview(item.image_url || "")}
                                  alt={title}
                                  style={{ cursor: "pointer", width: 60, height: "auto", borderRadius: 4 }}
                                />
                              </td>
                              <td>
                                <div
                                  style={{
                                    maxWidth: 200,
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                  title={tags}
                                >
                                  {tags}
                                </div>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary me-1"
                                  data-bs-toggle="modal"
                                  data-bs-target={`#editModal_${page}_${index}`}
                                  data-toggle="modal"
                                  data-target={`#editModal_${page}_${index}`}
                                >
                                  <i className="bi bi-pencil" /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger gallery-delete-btn"
                                  data-record-id={item._id}
                                  data-title={title}
                                  onClick={() => deleteGallery(item._id, title)}
                                >
                                  <i className="bi bi-trash" /> Delete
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

                <div id="galleryModals">
                  {rows.map((item, index) => (
                    <EditGalleryModal
                      key={`edit-${item._id}`}
                      item={item}
                      suffix={`_${page}_${index}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditGalleryModal({ item, suffix }: { item: GalleryItem; suffix: string }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleEnRef = useRef<HTMLInputElement>(null);
  const titleCebRef = useRef<HTMLInputElement>(null);
  const titleFrRef = useRef<HTMLInputElement>(null);
  const titleFilRef = useRef<HTMLInputElement>(null);
  const descriptionEnRef = useRef<HTMLTextAreaElement>(null);
  const descriptionCebRef = useRef<HTMLTextAreaElement>(null);
  const descriptionFrRef = useRef<HTMLTextAreaElement>(null);
  const descriptionFilRef = useRef<HTMLTextAreaElement>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const imageFileMobileRef = useRef<HTMLInputElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [dropLabel, setDropLabel] = useState(DROP_ZONE_PROMPT);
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

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const files = event.dataTransfer.files;
    const input = imageFileRef.current;
    if (!input || files.length === 0) return;
    const transfer = new DataTransfer();
    transfer.items.add(files[0]);
    input.files = transfer.files;
    setDropLabel(files[0].name);
  }, []);

  const save = useCallback(async () => {
    const titles: LocalizedText = {
      en: titleEnRef.current?.value.trim() ?? "",
      ceb: titleCebRef.current?.value.trim() ?? "",
      fr: titleFrRef.current?.value.trim() ?? "",
      fil_PH: titleFilRef.current?.value.trim() ?? "",
    };
    const descriptions: LocalizedText = {
      en: descriptionEnRef.current?.value.trim() ?? "",
      ceb: descriptionCebRef.current?.value.trim() ?? "",
      fr: descriptionFrRef.current?.value.trim() ?? "",
      fil_PH: descriptionFilRef.current?.value.trim() ?? "",
    };
    const imageFile = imageFileRef.current?.files?.[0] || imageFileMobileRef.current?.files?.[0];
    const tags = parseTags(tagsRef.current?.value ?? "");

    if (
      !titles.en || !titles.ceb || !titles.fr || !titles.fil_PH ||
      !descriptions.en || !descriptions.ceb || !descriptions.fr || !descriptions.fil_PH
    ) {
      window.notify("All titles and descriptions are required.", "warning");
      return;
    }
    if (imageFile && !imageFile.type.startsWith("image/")) {
      window.notify("Please upload a valid image file.", "warning");
      return;
    }
    const tagError = validateTags(tags);
    if (tagError) {
      window.notify(tagError, "warning");
      return;
    }

    const button = saveButtonRef.current;
    if (button) button.disabled = true;
    setSaving(true);
    const formData = new FormData();
    formData.append("title", JSON.stringify(titles));
    formData.append("description", JSON.stringify(descriptions));
    formData.append("tags", JSON.stringify(tags));
    if (imageFile) formData.append("image_file", imageFile);

    try {
      const result = await use_gallery_table.getState().update(
        { url: `/admin/api/update-gallery/${item._id}`, body: formData },
        { success: "Gallery updated.", failure: "Failed to update gallery." },
      );
      window.notify(result.message, result.ok ? "success" : "error");
      if (result.ok) hide_modal(modalRef.current);
    } catch (error) {
      console.error(error);
      window.notify("Error updating gallery.", "error");
    } finally {
      setSaving(false);
      if (button) button.disabled = false;
    }
  }, [item._id]);

  const modalId = `editModal${suffix}`;
  const prefix = `edit${suffix}`;

  return (
    <div
      ref={modalRef}
      className="modal fade"
      id={modalId}
      tabIndex={-1}
      aria-labelledby={`${modalId}Label`}
      aria-hidden="true"
    >
      <div ref={dialogRef} className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto" id={`${modalId}Label`}>
              Edit Gallery
            </h5>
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
            <form ref={formRef} id={`editForm${suffix}`}>
              <div className="card mb-3">
                <div className="card-header">
                  <h3 className="card-title">Titles (Multi-language)</h3>
                </div>
                <div className="card-body">
                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Title (EN) <span className="text-danger">*</span>
                      </label>
                      <input ref={titleEnRef} type="text" className="form-control" id={`editTitleEn${suffix}`} defaultValue={item.title?.en || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Title (Ceb) <span className="text-danger">*</span>
                      </label>
                      <input ref={titleCebRef} type="text" className="form-control" id={`editTitleCeb${suffix}`} defaultValue={item.title?.ceb || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Title (Fr) <span className="text-danger">*</span>
                      </label>
                      <input ref={titleFrRef} type="text" className="form-control" id={`editTitleFr${suffix}`} defaultValue={item.title?.fr || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Title (Fil) <span className="text-danger">*</span>
                      </label>
                      <input ref={titleFilRef} type="text" className="form-control" id={`editTitleFil${suffix}`} defaultValue={item.title?.fil_PH || ""} required />
                    </div>
                  </div>
                </div>
              </div>

              <div className="card mb-3">
                <div className="card-header">
                  <h3 className="card-title">Descriptions (Multi-language)</h3>
                </div>
                <div className="card-body">
                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Description (EN) <span className="text-danger">*</span>
                      </label>
                      <textarea ref={descriptionEnRef} className="form-control" id={`editDescriptionEn${suffix}`} rows={2} defaultValue={item.description?.en || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Description (Ceb) <span className="text-danger">*</span>
                      </label>
                      <textarea ref={descriptionCebRef} className="form-control" id={`editDescriptionCeb${suffix}`} rows={2} defaultValue={item.description?.ceb || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Description (Fr) <span className="text-danger">*</span>
                      </label>
                      <textarea ref={descriptionFrRef} className="form-control" id={`editDescriptionFr${suffix}`} rows={2} defaultValue={item.description?.fr || ""} required />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label">
                        Description (Fil) <span className="text-danger">*</span>
                      </label>
                      <textarea ref={descriptionFilRef} className="form-control" id={`editDescriptionFil${suffix}`} rows={2} defaultValue={item.description?.fil_PH || ""} required />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mb-3 d-none d-md-block">
                <label className="form-label">Image File (leave blank to keep current)</label>
                <div
                  id={`editDropZone${suffix}`}
                  className="dropzone"
                  onClick={() => imageFileRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleDrop}
                >
                  <p>{dropLabel}</p>
                  <input
                    ref={imageFileRef}
                    type="file"
                    id={`editImageFile${suffix}`}
                    accept="image/*"
                    hidden
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) setDropLabel(file.name);
                    }}
                  />
                </div>
              </div>

              <div className="mb-3 d-md-none">
                <label className="form-label">Image File (leave blank to keep current)</label>
                <input ref={imageFileMobileRef} type="file" className="form-control" id={`editImageFileMobile${suffix}`} accept="image/*" />
              </div>

              <div className="mb-3">
                <label className="form-label">Gallery Tags</label>
                <input ref={tagsRef} type="text" className="form-control" id={`editTags${suffix}`} defaultValue={(item.tags || []).join(", ")} placeholder="Comma-separated tags" />
              </div>
            </form>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
              Cancel
            </button>
            <button ref={saveButtonRef} type="button" className="btn btn-primary" id={`editGalleryBtn_${item._id}`} onClick={save} disabled={saving}>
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

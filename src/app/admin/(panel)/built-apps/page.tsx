import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { Clickable } from "@/components/site/Clickable";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const BUILT_APP_STYLES = `
  .ba-input-hidden {
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    padding: 0 !important;
    margin: -1px !important;
    overflow: hidden !important;
    clip: rect(0, 0, 0, 0) !important;
    white-space: nowrap !important;
    border: 0 !important;
  }

  .ba-dropzone {
    border: 2px dashed #adb5bd;
    border-radius: 10px;
    padding: 22px 14px;
    text-align: center;
    color: #6c757d;
    background: #f8f9fa;
    cursor: pointer;
    transition: border-color .15s ease, background-color .15s ease, color .15s ease;
  }

  .ba-dropzone:hover,
  .ba-dropzone.dragover {
    border-color: #0d6efd;
    background: #eef4ff;
    color: #0d6efd;
  }

  .ba-dropzone i {
    display: block;
    font-size: 1.6rem;
    margin-bottom: 4px;
  }

  .ba-dropzone span {
    font-size: .85rem;
  }

  .ba-drop-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }

  .ba-drop-preview:empty {
    display: none;
  }

  .ba-dropthumb {
    position: relative;
    width: 72px;
    height: 72px;
    flex-shrink: 0;
  }

  .ba-dropthumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid #ddd;
    display: block;
  }

  .ba-dropthumb button {
    position: absolute;
    top: -8px;
    right: -8px;
    width: 22px;
    height: 22px;
    padding: 0;
    line-height: 1;
    border-radius: 50%;
    border: 1px solid #dc3545;
    background: #fff;
    color: #dc3545;
    font-size: 14px;
    cursor: pointer;
  }

  @media (max-width: 480px) {
    .ba-dropzone {
      padding: 16px 10px;
    }

    .ba-dropthumb {
      width: 56px;
      height: 56px;
    }
  }

  .ba-admin-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .4rem;
  }

  @media (max-width: 768px) {
    .ba-admin-actions {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
    }

    .ba-admin-actions .btn {
      flex: 1 1 calc(50% - .4rem);
      min-width: 96px;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      gap: .35rem;
      margin-right: 0 !important;
    }

    #builtAppsTableBody td:last-child {
      min-width: 140px;
    }
  }
`;

export default async function AdminBuiltAppsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_built_apps"
      pathname="/admin/built-apps"
      title="Admin | Built Apps"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: BUILT_APP_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Built Apps</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Maintenance
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Built Apps
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>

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
                      id="perPageSelect"
                      className="form-select form-select-sm admin-table-filter-select"
                      style={{ width: "auto" }}
                      defaultValue="10"
                    >
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="20">20</option>
                    </select>
                    <span>entries</span>
                  </div>
                  <input
                    id="searchInput"
                    type="search"
                    className="form-control form-control-sm admin-table-filter-input"
                    style={{ width: "220px" }}
                    placeholder="Search apps, slug, or version"
                  />
                  <select
                    id="orderSelect"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "150px" }}
                    defaultValue="asc"
                  >
                    <option value="asc">Sort Order</option>
                    <option value="desc">Newest First</option>
                  </select>
                  <select
                    id="platformFilterSelect"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "140px" }}
                    defaultValue=""
                  >
                    <option value="">All Platforms</option>
                    <option value="mobile">Mobile</option>
                    <option value="desktop">Desktop</option>
                  </select>
                  <select
                    id="activeFilterSelect"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "150px" }}
                    defaultValue=""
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
                >
                  <i className="bi bi-plus-circle" /> Add App
                </button>
              </div>

              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>#</th>
                      <th>App</th>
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
                    <tr>
                      <td colSpan={9} className="text-center">
                        Loading...
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="d-flex justify-content-between align-items-center mt-3">
                <button id="prevPage" className="btn btn-outline-secondary btn-sm">
                  Prev
                </button>
                <span id="pageInfo" />
                <button id="nextPage" className="btn btn-outline-secondary btn-sm">
                  Next
                </button>
              </div>

              <div id="builtAppModals" />
            </div>
          </div>
        </div>
      </div>

      <div className="modal fade" id="addAppModal" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-lg">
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
                >
                  <i className="bi bi-arrows-fullscreen" />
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
              <form id="addBuiltAppForm">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">
                      Name (EN) <span className="text-danger">*</span>
                    </label>
                    <input type="text" id="addNameEn" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Name (Ceb)</label>
                    <input type="text" id="addNameCeb" className="form-control" />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Name (Fr)</label>
                    <input type="text" id="addNameFr" className="form-control" />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Name (Fil)</label>
                    <input type="text" id="addNameFil" className="form-control" />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Platform</label>
                    <select id="addPlatform" className="form-select" defaultValue="Mobile">
                      <option value="Mobile">Mobile</option>
                      <option value="Desktop">Desktop</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Version</label>
                    <input type="text" id="addVersion" className="form-control" placeholder="v1.0.0" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Sort Order</label>
                    <input type="number" id="addSortOrder" className="form-control" defaultValue="0" />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Icon (ion-icon name)</label>
                    <input type="text" id="addIcon" className="form-control" placeholder="apps-outline" />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Download URL</label>
                    <input
                      type="url"
                      id="addDownloadUrl"
                      className="form-control"
                      placeholder="https://mediafire.com/... or https://drive.google.com/..."
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label">App Icon Image (optional)</label>
                    <input
                      type="file"
                      id="addIconImage"
                      className="form-control"
                      accept="image/*"
                      data-dropzone="single"
                      data-drop-preview="addIconImagePreview"
                    />
                    <div className="ba-drop-preview" id="addIconImagePreview" />
                    <div className="form-text">
                      Drag a photo here or click to browse. Shown on the portfolio showcase card and
                      the app details header. Falls back to the ion-icon when empty.
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Short Description (EN)</label>
                    <textarea id="addShortEn" className="form-control" rows={2} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Short Description (Ceb)</label>
                    <textarea id="addShortCeb" className="form-control" rows={2} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Short Description (Fr)</label>
                    <textarea id="addShortFr" className="form-control" rows={2} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Short Description (Fil)</label>
                    <textarea id="addShortFil" className="form-control" rows={2} />
                  </div>

                  <div className="col-12">
                    <label className="form-label">
                      Full Description (EN) — separate paragraphs with a blank line
                    </label>
                    <textarea id="addFullEn" className="form-control" rows={4} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Full Description (Ceb)</label>
                    <textarea id="addFullCeb" className="form-control" rows={4} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Full Description (Fr)</label>
                    <textarea id="addFullFr" className="form-control" rows={4} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Full Description (Fil)</label>
                    <textarea id="addFullFil" className="form-control" rows={4} />
                  </div>

                  <div className="col-12">
                    <div className="card border">
                      <div className="card-header d-flex justify-content-between align-items-center">
                        <strong>Technologies</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          data-add-tech-row
                          data-target="#addTechnologiesContainer"
                        >
                          <i className="bi bi-plus" /> Add Technology
                        </button>
                      </div>
                      <div className="card-body">
                        <p className="text-muted small mb-2">
                          Shown as a spec sheet on the app details page. Choose &quot;Custom label&quot;
                          to write your own row name and Ionicons icon (e.g. code-slash-outline).
                        </p>
                        <div id="addTechnologiesContainer" className="d-grid gap-2" />
                      </div>
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Snapshots (optional images)</label>
                    <input
                      type="file"
                      id="addSnapshotFiles"
                      className="form-control"
                      accept="image/*"
                      multiple
                      data-dropzone="multiple"
                      data-drop-preview="addSnapshotFilesPreview"
                    />
                    <div className="ba-drop-preview" id="addSnapshotFilesPreview" />
                    <div className="form-text">
                      Drag photos here or click to browse. Each image becomes a snapshot slide on the
                      app details page.
                    </div>
                  </div>

                  <div className="col-12 form-check mt-2 ms-2">
                    <input className="form-check-input" type="checkbox" id="addIsActive" defaultChecked />
                    <label className="form-check-label" htmlFor="addIsActive">
                      Active (show on portfolio)
                    </label>
                  </div>
                </div>
              </form>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                Cancel
              </button>
              <Clickable
                type="button"
                className="btn btn-success"
                id="addAppBtn"
                data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Saving...'
                code="addBuiltApp()"
              >
                Save
              </Clickable>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

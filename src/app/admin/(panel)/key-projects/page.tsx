import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { Clickable } from "@/components/site/Clickable";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const KEY_PROJECT_STYLES = `
  .kp-admin-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .4rem;
  }

  @media (max-width: 768px) {
    .kp-admin-actions {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
    }

    .kp-admin-actions .btn {
      flex: 1 1 calc(50% - .4rem);
      min-width: 96px;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      gap: .35rem;
      margin-right: 0 !important;
    }

    #keyProjectsTableBody td:last-child {
      min-width: 140px;
    }
  }
`;

export default async function AdminKeyProjectsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_key_projects"
      pathname="/admin/key-projects"
      title="Admin | Key Projects"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: KEY_PROJECT_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Key Projects</h3>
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
                  Key Projects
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
                    placeholder="Search projects, stack, or status"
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
                    id="statusFilterSelect"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "150px" }}
                    defaultValue=""
                  >
                    <option value="">All Status</option>
                    <option value="shipped">Shipped</option>
                    <option value="building">Building</option>
                    <option value="planned">Planned</option>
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
                  data-bs-target="#addProjectModal"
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

              <div id="keyProjectModals" />
            </div>
          </div>
        </div>
      </div>

      <div className="modal fade" id="addProjectModal" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-lg">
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
              <form id="addKeyProjectForm">
                <div className="row g-3">
                  <div className="col-12">
                    <label className="form-label">
                      Image <span className="text-danger">*</span>
                    </label>
                    <input
                      type="file"
                      id="addImageFile"
                      className="form-control"
                      accept="image/*"
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Stack / Tech</label>
                    <input
                      type="text"
                      id="addStack"
                      className="form-control"
                      placeholder="Angular • Laravel"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Status</label>
                    <select id="addStatus" className="form-select" defaultValue="shipped">
                      <option value="shipped">Shipped</option>
                      <option value="building">Building</option>
                      <option value="planned">Planned</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Sort Order</label>
                    <input type="number" id="addSortOrder" className="form-control" defaultValue="0" />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Title (EN)</label>
                    <input type="text" id="addTitleEn" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Ceb)</label>
                    <input type="text" id="addTitleCeb" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Fr)</label>
                    <input type="text" id="addTitleFr" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Title (Fil)</label>
                    <input type="text" id="addTitleFil" className="form-control" required />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Description (EN)</label>
                    <textarea id="addDescEn" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Ceb)</label>
                    <textarea id="addDescCeb" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Fr)</label>
                    <textarea id="addDescFr" className="form-control" rows={2} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Description (Fil)</label>
                    <textarea id="addDescFil" className="form-control" rows={2} required />
                  </div>

                  <div className="col-12">
                    <div className="card border">
                      <div className="card-header d-flex justify-content-between align-items-center">
                        <strong>Additional Slides (for modal arrows)</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          data-add-slide-row
                          data-target="#addProjectSlidesContainer"
                        >
                          <i className="bi bi-plus" /> Add Slide
                        </button>
                      </div>
                      <div className="card-body">
                        <p className="text-muted small mb-2">
                          Cover image is included automatically as the first slide. Add more images
                          with title and description for the project modal.
                        </p>
                        <div id="addProjectSlidesContainer" className="d-grid gap-2" />
                      </div>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Demo URL</label>
                    <input type="url" id="addDemoUrl" className="form-control" placeholder="https://..." />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Repo URL</label>
                    <input type="url" id="addRepoUrl" className="form-control" placeholder="https://..." />
                  </div>
                  <div className="col-12 form-check mt-2 ms-2">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="addIsActive"
                      defaultChecked
                    />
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
              <Clickable
                type="button"
                className="btn btn-success"
                id="addProjectBtn"
                data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Saving...'
                code="addKeyProject()"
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
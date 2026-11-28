import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { Clickable } from "@/components/site/Clickable";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export default async function AdminVideoPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_video"
      pathname="/admin/video"
      title="Admin | Video"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Video</h3>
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
                  Video
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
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
                          id="perPageSelect"
                          className="form-select form-select-sm admin-table-filter-select"
                          style={{ width: "auto" }}
                          defaultValue="10"
                        >
                          <option value="5">5</option>
                          <option value="10">10</option>
                          <option value="20">20</option>
                          <option value="50">50</option>
                        </select>
                        <span>entries</span>
                      </div>
                      <input
                        id="searchInput"
                        type="search"
                        className="form-control form-control-sm admin-table-filter-input"
                        style={{ width: "220px" }}
                        placeholder="Search title, description, or tags"
                      />
                      <select
                        id="orderSelect"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "150px" }}
                        defaultValue="desc"
                      >
                        <option value="desc">Newest First</option>
                        <option value="asc">Oldest First</option>
                      </select>
                    </div>
                    <div className="admin-table-action">
                      <button
                        className="btn btn-success"
                        data-bs-toggle="modal"
                        data-bs-target="#addVideoModal"
                      >
                        <i className="bi bi-plus-circle" /> Add Video
                      </button>
                    </div>
                    <div
                      className="modal fade"
                      id="addVideoModal"
                      tabIndex={-1}
                      aria-labelledby="addVideoModalLabel"
                      aria-hidden="true"
                    >
                      <div className="modal-dialog">
                        <div className="modal-content">
                          <div className="modal-header">
                            <h5 className="modal-title me-auto">Add New Video</h5>
                            <div className="d-flex align-items-center gap-1">
                              <button
                                type="button"
                                className="btn p-1 preview-header-btn"
                                id="addVideoMaximizeBtn"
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
                            <form id="addVideoForm">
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
                                      <input type="text" className="form-control" id="addTitle" required />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Title (Ceb) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addTitleCeb"
                                        required
                                      />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Title (Fr) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addTitleFr"
                                        required
                                      />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Title (Fil) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addTitleFil"
                                        required
                                      />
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
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addDescription"
                                        required
                                      />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Description (Ceb) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addDescriptionCeb"
                                        required
                                      />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Description (Fr) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addDescriptionFr"
                                        required
                                      />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                      <label className="form-label">
                                        Description (Fil) <span className="text-danger">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        className="form-control"
                                        id="addDescriptionFil"
                                        required
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="mb-3">
                                <label className="form-label">
                                  Video File <span className="text-danger">*</span>
                                </label>
                                <input
                                  type="file"
                                  className="form-control"
                                  id="addVideoFile"
                                  accept="video/*"
                                  required
                                />
                              </div>
                              <div className="mb-3">
                                <label className="form-label">
                                  Video Tags <span className="text-danger">*</span>
                                </label>
                                <input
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
                            <Clickable
                              type="button"
                              className="btn btn-success"
                              id="addVideoBtn"
                              data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Saving...'
                              code="addVideo()"
                            >
                              Save
                            </Clickable>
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
                          <th>File</th>
                          <th>Tags</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody id="videoTableBody">
                        <tr>
                          <td colSpan={6} className="text-center">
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

                  <div id="videoModals" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

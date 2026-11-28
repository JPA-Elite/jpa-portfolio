import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { Clickable } from "@/components/site/Clickable";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const ROADMAP_STYLES = `
  .company-roadmap-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .4rem;
  }

  .company-roadmap-actions .btn {
    white-space: nowrap;
  }

  .activity-row-card {
    border: 1px solid var(--bs-border-color);
    border-radius: .75rem;
    padding: .75rem;
    background: var(--bs-body-bg);
  }

  .table-responsive-wrapper {
    width: 100%;
    overflow-x: auto;
  }

  @media (max-width: 768px) {
    .company-roadmap-actions {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
    }

    .company-roadmap-actions .btn {
      flex: 1 1 calc(50% - .4rem);
      min-width: 96px;
      justify-content: center;
      display: inline-flex;
      align-items: center;
      gap: .35rem;
    }

    #companyRoadmapsTableBody td:last-child {
      min-width: 145px;
    }

    .company-roadmap-summary {
      max-width: 220px !important;
    }
  }
`;

export default async function AdminCompanyRoadmapsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_company_roadmaps"
      pathname="/admin/company-roadmaps"
      title="Admin | Company Roadmaps"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: ROADMAP_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Company Roadmaps</h3>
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
                  Company Roadmaps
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
                    placeholder="Search company, role, or period"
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
                    id="employmentTypeFilterSelect"
                    className="form-select form-select-sm admin-table-filter-select"
                    style={{ width: "170px" }}
                    defaultValue=""
                  >
                    <option value="">All Employment Types</option>
                    <option value="Internship">Internship</option>
                    <option value="Full-time">Full-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Freelance">Freelance</option>
                    <option value="Experience">Experience</option>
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
                  data-bs-target="#addRoadmapModal"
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

              <div id="companyRoadmapModals" />
            </div>
          </div>
        </div>
      </div>

      <div className="modal fade" id="addRoadmapModal" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-xl">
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
              <form id="addCompanyRoadmapForm">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">
                      Company Name <span className="text-danger">*</span>
                    </label>
                    <input type="text" id="addCompanyName" className="form-control" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">
                      Role Title <span className="text-danger">*</span>
                    </label>
                    <input type="text" id="addRoleTitle" className="form-control" required />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label">
                      Period <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      id="addPeriod"
                      className="form-control"
                      placeholder="2024 - Present"
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Employment Type</label>
                    <select id="addEmploymentType" className="form-select" defaultValue="Internship">
                      <option value="Internship">Internship</option>
                      <option value="Full-time">Full-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Freelance">Freelance</option>
                      <option value="Experience">Experience</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Location</label>
                    <input
                      type="text"
                      id="addLocation"
                      className="form-control"
                      placeholder="Cebu City"
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Definition</label>
                    <textarea
                      id="addDefinition"
                      className="form-control"
                      rows={3}
                      placeholder="Define the role and its focus."
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Summary</label>
                    <textarea
                      id="addSummary"
                      className="form-control"
                      rows={3}
                      placeholder="Short narrative / overview."
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Highlights (one per line)</label>
                    <textarea
                      id="addHighlights"
                      className="form-control"
                      rows={4}
                      placeholder={"Built X feature\nCollaborated with team\nImproved workflow"}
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
                              id="addRoleTitleCeb"
                              className="form-control"
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Role Title (Tagalog)</label>
                            <input
                              type="text"
                              id="addRoleTitleFil"
                              className="form-control"
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Definition (Cebuano)</label>
                            <textarea
                              id="addDefinitionCeb"
                              className="form-control"
                              rows={3}
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Definition (Tagalog)</label>
                            <textarea
                              id="addDefinitionFil"
                              className="form-control"
                              rows={3}
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Summary (Cebuano)</label>
                            <textarea
                              id="addSummaryCeb"
                              className="form-control"
                              rows={3}
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Summary (Tagalog)</label>
                            <textarea
                              id="addSummaryFil"
                              className="form-control"
                              rows={3}
                              placeholder="Optional translation"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Highlights (Cebuano, one per line)</label>
                            <textarea
                              id="addHighlightsCeb"
                              className="form-control"
                              rows={4}
                              placeholder="Optional translation list"
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Highlights (Tagalog, one per line)</label>
                            <textarea
                              id="addHighlightsFil"
                              className="form-control"
                              rows={4}
                              placeholder="Optional translation list"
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
                      id="addAccentColor"
                      className="form-control form-control-color"
                      defaultValue="#2962ff"
                      title="Accent color"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Sort Order</label>
                    <input type="number" id="addSortOrder" className="form-control" defaultValue="0" />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">
                      Cover Image <span className="text-danger">*</span>
                    </label>
                    <input
                      type="file"
                      id="addCoverImageFile"
                      className="form-control"
                      accept="image/*"
                      required
                    />
                  </div>
                  <div className="col-md-6 d-flex align-items-end">
                    <div className="form-check ms-2 mb-2">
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

                  <div className="col-12">
                    <div className="card border">
                      <div className="card-header d-flex justify-content-between align-items-center">
                        <strong>Activity Images</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          data-add-activity-row
                          data-target="#addActivityRows"
                        >
                          <i className="bi bi-plus" /> Add Activity Image
                        </button>
                      </div>
                      <div className="card-body">
                        <p className="text-muted small mb-2">
                          Add activity images with optional title/caption for the roadmap card
                          gallery.
                        </p>
                        <div id="addActivityRows" className="d-grid gap-2" />
                      </div>
                    </div>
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
                id="addRoadmapBtn"
                data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Saving...'
                code="addCompanyRoadmap()"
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

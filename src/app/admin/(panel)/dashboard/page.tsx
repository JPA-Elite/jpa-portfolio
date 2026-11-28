import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

function Breadcrumb() {
  return (
    <div className="app-content-header">
      <div className="container-fluid">
        <div className="row">
          <div className="col-sm-6">
            <h3 className="mb-0">Dashboard</h3>
          </div>
          <div className="col-sm-6">
            <ol className="breadcrumb float-sm-end">
              <li className="breadcrumb-item">
                <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
              </li>
              <li className="breadcrumb-item active" aria-current="page">
                Dashboard
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function AdminDashboardPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_dashboard"
      pathname="/admin/dashboard"
      title="Admin | Dashboard"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={
        <>
          <link
            rel="stylesheet"
            href="https://cdn.jsdelivr.net/npm/apexcharts@3.37.1/dist/apexcharts.css"
            crossOrigin="anonymous"
          />
          <link
            rel="stylesheet"
            href="https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/css/jsvectormap.min.css"
            crossOrigin="anonymous"
          />
        </>
      }
    >
      <Breadcrumb />
      <div className="app-content">
        <div className="container-fluid">
          <div className="row justify-content-center text-center">
            <div className="col-lg-3 col-6 dash-cards">
              <div className="small-box text-bg-success">
                <div className="inner">
                  <h3 id="visitorCount">0</h3>
                  <p>Visitors Per Click</p>
                </div>
                <div className="icon">
                  <i className="bi bi-graph-up" />
                </div>
              </div>
            </div>
            <div className="col-lg-3 col-6 dash-cards">
              <div className="small-box text-bg-danger">
                <div className="inner">
                  <h3 id="botCount">0</h3>
                  <p>Bots Per Click</p>
                </div>
                <div className="icon">
                  <i className="bi bi-robot" />
                </div>
              </div>
            </div>
          </div>
          <div className="row justify-content-center text-center mt-2 g-3 dash-cards">
            <div className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
              <div className="small-box text-bg-primary">
                <div className="inner">
                  <h3 id="musicCount">0</h3>
                  <p>Music Posts</p>
                </div>
                <div className="icon">
                  <i className="bi bi-music-note-list" />
                </div>
              </div>
            </div>
            <div className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
              <div className="small-box text-bg-info">
                <div className="inner">
                  <h3 id="galleryCount">0</h3>
                  <p>Gallery Posts</p>
                </div>
                <div className="icon">
                  <i className="bi bi-images" />
                </div>
              </div>
            </div>
            <div className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
              <div className="small-box text-bg-warning">
                <div className="inner">
                  <h3 id="videoCount">0</h3>
                  <p>Video Posts</p>
                </div>
                <div className="icon">
                  <i className="bi bi-camera-video" />
                </div>
              </div>
            </div>
            <div className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
              <div className="small-box text-bg-secondary">
                <div className="inner">
                  <h3 id="keyProjectCount">0</h3>
                  <p>Key Projects</p>
                </div>
                <div className="icon">
                  <i className="bi bi-kanban" />
                </div>
              </div>
            </div>
            <div className="col-xl-2 col-lg-3 col-md-4 col-6 dash-cards">
              <div className="small-box text-bg-dark">
                <div className="inner">
                  <h3 id="companyRoadmapCount">0</h3>
                  <p>Company Roadmaps</p>
                </div>
                <div className="icon">
                  <i className="bi bi-diagram-3" />
                </div>
              </div>
            </div>
          </div>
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
                  <span className="visitor-devices-total" id="deviceBreakdownTotal">
                    0 visits
                  </span>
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
                        <g id="deviceDonutSegments" />
                      </svg>
                      <div className="visitor-devices-center">
                        <strong id="deviceBreakdownTotalCount">0</strong>
                        <span>total visits</span>
                      </div>
                    </div>
                    <div className="visitor-devices-details">
                      <ul className="visitor-devices-legend" id="deviceBreakdownLegend" />
                      <p className="visitor-devices-empty" id="deviceBreakdownEmpty" hidden>
                        No visitor device data yet. New visits will appear here.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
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
                        id="activityPerPage"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "auto" }}
                        defaultValue="10"
                      >
                        <option value="5">5</option>
                        <option value="10">10</option>
                        <option value="20">20</option>
                        <option value="50">50</option>
                      </select>
                    </div>
                    <input
                      id="activitySearchInput"
                      type="search"
                      className="form-control form-control-sm admin-table-filter-input"
                      style={{ width: "220px" }}
                      placeholder="Search user, method, path, details"
                    />
                    <select
                      id="activityOrderSelect"
                      className="form-select form-select-sm admin-table-filter-select"
                      style={{ width: "150px" }}
                      defaultValue="desc"
                    >
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                    <button id="clearActivityBtn" className="btn btn-outline-danger btn-sm">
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
                        <tr>
                          <td colSpan={6} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="d-flex justify-content-between align-items-center mt-3">
                    <button id="activityPrevPage" className="btn btn-outline-secondary btn-sm">
                      Prev
                    </button>
                    <span id="activityPageInfo" />
                    <button id="activityNextPage" className="btn btn-outline-secondary btn-sm">
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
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
                          id="visitsPerPage"
                          className="form-select form-select-sm admin-table-filter-select"
                          style={{ width: "auto" }}
                          defaultValue="10"
                        >
                          <option value="5">5</option>
                          <option value="10">10</option>
                          <option value="20">20</option>
                          <option value="50">50</option>
                        </select>
                      </div>
                      <input
                        id="visitsSearchInput"
                        type="search"
                        className="form-control form-control-sm admin-table-filter-input"
                        style={{ width: "220px" }}
                        placeholder="Search system, device, browser, page, source, ip..."
                      />
                      <select
                        id="visitsOrderSelect"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "150px" }}
                        defaultValue="desc"
                      >
                        <option value="desc">Newest First</option>
                        <option value="asc">Oldest First</option>
                      </select>
                      <button id="clearVisitsBtn" className="btn btn-outline-danger btn-sm">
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
                          <tr>
                            <td colSpan={11} className="text-center">
                              Loading...
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-3">
                      <button id="visitsPrevPage" className="btn btn-outline-secondary btn-sm">
                        Prev
                      </button>
                      <span id="visitsPageInfo" />
                      <button id="visitsNextPage" className="btn btn-outline-secondary btn-sm">
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

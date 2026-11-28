import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const MESSAGE_STYLES = `
  .msg-text { word-break: break-word; }
  .msg-toggle { text-decoration: none; cursor: pointer; }
  .msg-toggle:hover { text-decoration: underline; }
`;

export default async function AdminBookingRequestsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_booking_requests"
      pathname="/admin/booking-requests"
      title="Admin | Booking Requests"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: MESSAGE_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Booking Requests</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Booking Requests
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
                        placeholder="Search by name or email"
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
                    <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
                      <button id="clearBookingRequestsBtn" className="btn btn-outline-danger btn-sm">
                        <i className="bi bi-trash" /> Clear All
                      </button>
                    </div>
                  </div>
                  <div className="table-responsive-wrapper">
                    <table className="table table-bordered table-hover">
                      <thead className="table-light">
                        <tr>
                          <th>#</th>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Date</th>
                          <th>Time</th>
                          <th>Message</th>
                          <th>Submitted</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody id="bookingRequestsTableBody">
                        <tr>
                          <td colSpan={8} className="text-center">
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
                  <div id="bookingRequestsModals" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

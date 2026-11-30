import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { BookingRequestsPanel } from "@/components/admin/BookingRequestsPanel";
import { read_flashes } from "@/security/flash";

export const dynamic = "force-dynamic";

const MESSAGE_STYLES = `
  .msg-text { word-break: break-word; }
  .msg-toggle { text-decoration: none; cursor: pointer; }
  .msg-toggle:hover { text-decoration: underline; }
`;

export default async function AdminBookingRequestsPage() {
  const messages = await read_flashes();

  return (
    <AdminPage
      page_key="admin_booking_requests"
      title="Admin | Booking Requests"
      messages={messages}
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
      <BookingRequestsPanel />
    </AdminPage>
  );
}

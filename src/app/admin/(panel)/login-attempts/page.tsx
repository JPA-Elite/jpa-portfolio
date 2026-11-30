import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { LoginAttemptsPanel } from "@/components/admin/LoginAttemptsPanel";
import { read_flashes } from "@/security/flash";

export const dynamic = "force-dynamic";

export default async function AdminLoginAttemptsPage() {
  const messages = await read_flashes();

  return (
    <AdminPage
      page_key="admin_login_attempts"
      title="Admin | Login Attempts"
      messages={messages}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Login Attempts</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Login Attempts
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
      <LoginAttemptsPanel />
    </AdminPage>
  );
}

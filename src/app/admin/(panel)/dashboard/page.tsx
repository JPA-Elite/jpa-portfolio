import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { DashboardPanel } from "@/components/admin/DashboardPanel";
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
    >
      <Breadcrumb />
      <DashboardPanel />
    </AdminPage>
  );
}

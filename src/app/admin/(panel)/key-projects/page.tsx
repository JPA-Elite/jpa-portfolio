import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { KeyProjectsPanel } from "@/components/admin/KeyProjectsPanel";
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

      <KeyProjectsPanel />
    </AdminPage>
  );
}

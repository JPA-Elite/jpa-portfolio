import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { CompanyRoadmapsPanel } from "@/components/admin/CompanyRoadmapsPanel";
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

      <CompanyRoadmapsPanel />
    </AdminPage>
  );
}

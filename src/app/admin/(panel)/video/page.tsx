import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { VideoPanel } from "@/components/admin/VideoPanel";
import { read_flashes } from "@/security/flash";

export const dynamic = "force-dynamic";

export default async function AdminVideoPage() {
  const messages = await read_flashes();

  return (
    <AdminPage
      page_key="admin_video"
      title="Admin | Video"
      messages={messages}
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
      <VideoPanel />
    </AdminPage>
  );
}

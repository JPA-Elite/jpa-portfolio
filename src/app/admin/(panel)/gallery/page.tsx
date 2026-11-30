import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { GalleryPanel } from "@/components/admin/GalleryPanel";
import { read_flashes } from "@/security/flash";

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  const messages = await read_flashes();

  return (
    <AdminPage
      page_key="admin_gallery"
      title="Admin | Gallery"
      messages={messages}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Gallery</h3>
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
                  Gallery
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
      <GalleryPanel />
    </AdminPage>
  );
}

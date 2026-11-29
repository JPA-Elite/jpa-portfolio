import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { BuiltAppsPanel } from "@/components/admin/BuiltAppsPanel";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const BUILT_APP_STYLES = `
  .ba-input-hidden {
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    padding: 0 !important;
    margin: -1px !important;
    overflow: hidden !important;
    clip: rect(0, 0, 0, 0) !important;
    white-space: nowrap !important;
    border: 0 !important;
  }

  .ba-dropzone {
    border: 2px dashed #adb5bd;
    border-radius: 10px;
    padding: 22px 14px;
    text-align: center;
    color: #6c757d;
    background: #f8f9fa;
    cursor: pointer;
    transition: border-color .15s ease, background-color .15s ease, color .15s ease;
  }

  .ba-dropzone:hover,
  .ba-dropzone.dragover {
    border-color: #0d6efd;
    background: #eef4ff;
    color: #0d6efd;
  }

  .ba-dropzone i {
    display: block;
    font-size: 1.6rem;
    margin-bottom: 4px;
  }

  .ba-dropzone span {
    font-size: .85rem;
  }

  .ba-drop-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }

  .ba-drop-preview:empty {
    display: none;
  }

  .ba-dropthumb {
    position: relative;
    width: 72px;
    height: 72px;
    flex-shrink: 0;
  }

  .ba-dropthumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid #ddd;
    display: block;
  }

  .ba-dropthumb button {
    position: absolute;
    top: -8px;
    right: -8px;
    width: 22px;
    height: 22px;
    padding: 0;
    line-height: 1;
    border-radius: 50%;
    border: 1px solid #dc3545;
    background: #fff;
    color: #dc3545;
    font-size: 14px;
    cursor: pointer;
  }

  @media (max-width: 480px) {
    .ba-dropzone {
      padding: 16px 10px;
    }

    .ba-dropthumb {
      width: 56px;
      height: 56px;
    }
  }

  .ba-admin-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .4rem;
  }

  @media (max-width: 768px) {
    .ba-admin-actions {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
    }

    .ba-admin-actions .btn {
      flex: 1 1 calc(50% - .4rem);
      min-width: 96px;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      gap: .35rem;
      margin-right: 0 !important;
    }

    #builtAppsTableBody td:last-child {
      min-width: 140px;
    }
  }
`;

export default async function AdminBuiltAppsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_built_apps"
      pathname="/admin/built-apps"
      title="Admin | Built Apps"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: BUILT_APP_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Built Apps</h3>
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
                  Built Apps
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      <BuiltAppsPanel />
    </AdminPage>
  );
}

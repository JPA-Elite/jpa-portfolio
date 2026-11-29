import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const OTP_SKELETON_STYLES = `
  .otp-email-skeleton .skeleton-panel{
    display:flex;
    flex-direction:column;
    gap:12px;
    padding:18px 0;
  }
  .otp-email-skeleton .skeleton-line{
    height:18px;
    border-radius:8px;
    background: linear-gradient(
      90deg,
      rgba(15,23,42,0.18) 0%,
      rgba(15,23,42,0.30) 40%,
      rgba(15,23,42,0.18) 80%
    );
    background-size:200% 100%;
    animation: otp-shimmer 1s ease-in-out infinite;
    opacity: 1;
  }
  .otp-email-skeleton .skeleton-line--short{ width:70%; }
  .otp-email-skeleton .skeleton-line--medium{ width:90%; }
  .otp-email-skeleton .skeleton-line--full{ width:100%; }

  @keyframes otp-shimmer{
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;

export default async function AdminSettingsPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_settings"
      pathname="/admin/settings"
      title="Admin | Settings"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: OTP_SKELETON_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Settings</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Settings
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      <SettingsPanel
        initialUsername={String(admin.session.get("username") || "")}
        initialAvatar={admin.avatar}
        initialUserId={String(admin.session.get("user_id") || "")}
      />
    </AdminPage>
  );
}

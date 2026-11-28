import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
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

      <div className="app-content">
        <div className="container-fluid">
          <div className="row mt-4">
            <div className="col-md-12">
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">
                    <i className="bi bi-person-circle me-2" />
                    Profile Settings
                  </h3>
                </div>
                <div className="card-body">
                  <form id="profileForm">
                    <div className="row g-3 align-items-start">
                      <div className="col-lg-4 col-md-5">
                        <label htmlFor="profileImage" className="form-label">
                          Profile Image
                        </label>
                        <div className="d-flex flex-column align-items-start gap-2">
                          <img
                            id="profileImagePreview"
                            src={admin.avatar}
                            alt="Admin profile image"
                            className="rounded-circle border"
                            style={{ width: "96px", height: "96px", objectFit: "cover" }}
                          />
                          <input
                            type="file"
                            className="form-control"
                            id="profileImage"
                            name="profileImage"
                            accept="image/*"
                          />
                          <small className="text-muted">
                            Optional. Upload a new image to update avatar.
                          </small>
                        </div>
                        <small id="profileImageError" className="text-danger d-none" />
                      </div>

                      <div className="col-lg-8 col-md-7">
                        <div className="row g-3">
                          <div className="col-12">
                            <label htmlFor="username" className="form-label">
                              Username
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="username"
                              name="username"
                              defaultValue={String(admin.session.get("username") || "")}
                            />
                            <small id="usernameError" className="text-danger d-none" />
                          </div>

                          <div className="col-md-6">
                            <label htmlFor="password" className="form-label">
                              Password
                            </label>
                            <input
                              type="password"
                              className="form-control"
                              id="password"
                              name="password"
                              placeholder="Enter new password"
                            />
                            <small id="passwordError" className="text-danger d-none" />
                          </div>

                          <div className="col-md-6">
                            <label htmlFor="confirmPassword" className="form-label">
                              Confirm Password
                            </label>
                            <input
                              type="password"
                              className="form-control"
                              id="confirmPassword"
                              name="confirmPassword"
                              placeholder="Confirm new password"
                            />
                            <small id="confirmPasswordError" className="text-danger d-none" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <button type="submit" className="btn btn-primary mt-3">
                      Save Changes
                    </button>
                  </form>

                  <div id="responseMessage" className="mt-3" />
                </div>
              </div>

              <div className="card mt-4 shadow-sm">
                <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 admin-table-toolbar">
                  <h3 className="card-title mb-0">
                    <i className="bi bi-envelope me-2" />
                    OTP Email Configuration
                  </h3>
                  <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
                    <button id="saveOtpEmailBtn" type="button" className="btn btn-primary btn-sm">
                      <i className="bi bi-save me-2" />
                      Save OTP Email
                    </button>
                  </div>
                </div>

                <style dangerouslySetInnerHTML={{ __html: OTP_SKELETON_STYLES }} />

                <div className="card-body">
                  <div id="otpEmailSkeleton" className="otp-email-skeleton">
                    <div className="skeleton-panel" aria-hidden="true">
                      <div className="skeleton-line skeleton-line--short" />
                      <div className="skeleton-line skeleton-line--full" />
                      <div className="skeleton-line skeleton-line--medium" />
                    </div>
                  </div>

                  <div id="otpEmailContent" className="d-none">
                    <div className="row g-3 align-items-end">
                      <div className="col-md-7">
                        <label htmlFor="otpEmailInput" className="form-label fw-bold">
                          Admin OTP email
                        </label>
                        <input
                          id="otpEmailInput"
                          type="email"
                          className="form-control"
                          placeholder="you@example.com"
                          autoComplete="email"
                        />
                        <div id="otpEmailError" className="text-danger mt-2 d-none" />
                      </div>

                      <div className="col-md-5">
                        <div
                          id="otpEmailStatus"
                          className="alert alert-info mb-0 d-none"
                          role="alert"
                        />
                      </div>
                    </div>

                    <div className="mt-3 text-muted">
                      The admin login OTP will be sent to this email. Only admins can edit this
                      value.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Script from "next/script";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { FlashToasts } from "@/components/admin/FlashToasts";
import { OtpVerifyModal } from "@/components/admin/OtpVerifyModal";
import { read_flashes } from "@/security/flash";
import { SessionStore } from "@/security/session";
import { record_page_visit } from "@/lib/visit-tracking";
import { loginAction } from "./actions";

export const dynamic = "force-dynamic";

const FACE_VERIFIED_SESSION_KEY = "face_verified";

function otp_length(): number {
  const parsed = Number.parseInt(process.env.ADMIN_OTP_LENGTH ?? "6", 10);
  return Number.isNaN(parsed) || parsed <= 0 ? 6 : parsed;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  record_page_visit("/admin/login");
  const params = await searchParams;
  const session = await SessionStore.load();
  const user_id = session.get("user_id");
  const is_admin = Boolean(user_id) && session.get("role") === ROLE_ADMIN;

  if (is_admin && session.get(FACE_VERIFIED_SESSION_KEY)) {
    redirect("/admin/dashboard");
  }

  const show_face_modal = is_admin && Boolean(session.get("_admin_otp_pending"));
  const nonce = (await headers()).get("x-admin-login-nonce") ?? "";
  const messages = await read_flashes();
  const error = String(params.error ?? "");
  const errors: Record<string, string> = {};
  if (error === "username") {
    errors.username = "Username is required.";
  }
  if (error === "password") {
    errors.password = "Password is required.";
  }
  const hcaptcha_enabled = !["false", "0", "no", "off"].includes(
    (process.env.HCAPTCHA_ENABLED ?? "true").toLowerCase(),
  );
  const hcaptcha_site_key = process.env.HCAPTCHA_SITE_KEY ?? "";

  return (
    <>
      <title>AdminLTE | Admin Login</title>
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free/css/all.min.css"
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/admin-lte@3.2/dist/css/adminlte.min.css"
      />
      {hcaptcha_enabled ? (<Script src="https://hcaptcha.com/1/api.js" strategy="afterInteractive" />) : null}
      <PageStyles page_key="admin_login" />

      <div className="login-box">
        <div className="login-logo">
          <a href="#">
            <b>JPA</b>-Admin
          </a>
        </div>

        <FlashToasts messages={messages} />

        <div className="card">
          <div className="card-body login-card-body">
            <p className="login-box-msg">Sign in to start your session</p>

            <form action={loginAction}>
              <input type="hidden" name="_admin_login_nonce" value={nonce} />
              <div
                style={{
                  position: "absolute",
                  left: "-9999px",
                  width: "1px",
                  height: "1px",
                  overflow: "hidden",
                }}
                aria-hidden="true"
              >
                <label htmlFor="company_website">Company website</label>
                <input
                  type="text"
                  id="company_website"
                  name="company_website"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <div className="input-group mb-3">
                <input
                  type="text"
                  name="username"
                  className={`form-control${errors.username ? " is-invalid" : ""}`}
                  placeholder="Username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <div className="input-group-append">
                  <div className="input-group-text">
                    <span className="fas fa-user" />
                  </div>
                </div>
                {errors.username ? (
                  <div className="invalid-feedback d-block">{errors.username}</div>
                ) : null}
              </div>

              <div className="input-group mb-3">
                <input
                  type="password"
                  name="password"
                  className={`form-control${errors.password ? " is-invalid" : ""}`}
                  placeholder="Password"
                  autoComplete="current-password"
                />
                <div className="input-group-append">
                  <div className="input-group-text">
                    <span className="fas fa-lock" />
                  </div>
                </div>
                {errors.password ? (
                  <div className="invalid-feedback d-block">{errors.password}</div>
                ) : null}
              </div>

              {hcaptcha_enabled ? (
                <div className="form-group">
                  <div className="captcha-wrapper">
                    <div className="h-captcha" data-sitekey={hcaptcha_site_key} suppressHydrationWarning />
                  </div>
                </div>
              ) : null}

              <div className="row">
                <div className="col-8">
                  <div className="icheck-primary">
                    <input type="checkbox" id="remember" name="remember" />
                    <label htmlFor="remember">Remember Me</label>
                  </div>
                </div>
                <div className="col-4">
                  <button type="submit" className="btn btn-primary btn-block">
                    Sign In
                  </button>
                </div>
              </div>

              <div className="row mt-2">
                <div className="col-12">
                  <a href="/portfolio" className="btn btn-secondary btn-block">
                    <i className="fas fa-arrow-left mr-1" /> Back
                  </a>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <OtpVerifyModal show={show_face_modal} otp_length={otp_length()} />

      <Script src="https://cdn.jsdelivr.net/npm/jquery@3.6.4/dist/jquery.min.js" strategy="afterInteractive" />
      <Script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.bundle.min.js" strategy="afterInteractive" />
      <Script src="https://cdn.jsdelivr.net/npm/admin-lte@3.2/dist/js/adminlte.min.js" strategy="afterInteractive" />
      <PageScripts page_key="admin_login" />
    </>
  );
}

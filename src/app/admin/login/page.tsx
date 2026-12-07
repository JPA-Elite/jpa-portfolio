import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Script from "next/script";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { FlashToasts } from "@/components/admin/FlashToasts";
import { OtpVerifyModal } from "@/components/admin/OtpVerifyModal";
import { ToastHost } from "@/components/site/ToastHost";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { MFA_VERIFIED_SESSION_KEY } from "@/security/admin_access";
import { read_flashes } from "@/security/flash";
import { SessionStore } from "@/security/session";
import { record_page_visit } from "@/lib/visit-tracking";
import { loginAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Login",
  robots: { index: false, follow: false },
};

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

  if (is_admin && session.get(MFA_VERIFIED_SESSION_KEY)) {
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

            <AdminLoginForm
              action={loginAction}
              nonce={nonce}
              errors={errors}
              hcaptcha_enabled={hcaptcha_enabled}
              hcaptcha_site_key={hcaptcha_site_key}
            />
          </div>
        </div>
      </div>

      <OtpVerifyModal show={show_face_modal} otp_length={otp_length()} />

      <script src="https://cdn.jsdelivr.net/npm/jquery@3.6.4/dist/jquery.min.js" />
      <script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.bundle.min.js" />
      <script src="https://cdn.jsdelivr.net/npm/admin-lte@3.2/dist/js/adminlte.min.js" />
      <PageScripts page_key="admin_login" />
      <ToastHost />
    </>
  );
}

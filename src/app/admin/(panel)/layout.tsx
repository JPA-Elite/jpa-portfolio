import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ADMIN_LOGO_IMAGE } from "@/core/configurations";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { get_admin_context } from "@/lib/admin-context";
import { ADMIN_LOGIN_PATH, MFA_VERIFIED_SESSION_KEY } from "@/security/admin_access";
import { SessionStore } from "@/security/session";
import { AdminConfirmDeleteModal } from "@/components/admin/AdminConfirmDeleteModal";
import { AdminImagePreviewModal } from "@/components/admin/AdminImagePreviewModal";
import { AdminSessionGuard } from "@/components/admin/AdminSessionGuard";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminVideoPreviewModal } from "@/components/admin/AdminVideoPreviewModal";
import { Clickable } from "@/components/site/Clickable";
import { ToastHost } from "@/components/site/ToastHost";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await SessionStore.load();
  const user_id = session.get("user_id");

  if (!user_id || session.get("role") !== ROLE_ADMIN) {
    redirect("/admin/login-required");
  }

  if (!session.get(MFA_VERIFIED_SESSION_KEY)) {
    redirect(ADMIN_LOGIN_PATH);
  }

  const admin = await get_admin_context();

  return (
    <div className="app-wrapper">
      <AdminSessionGuard />
      <AdminShell username={admin.username} avatar={admin.avatar}>
        {children}
      </AdminShell>
      <AdminConfirmDeleteModal />
      <AdminImagePreviewModal />
      <AdminVideoPreviewModal />
      <ToastHost />
      <Clickable
        as="link"
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/@fontsource/source-sans-3@5.0.12/index.css"
        integrity="sha256-tXJfXfp6Ewt1ilPzLDtQnJV4hclT9XuaZUKyUvmyr+Q="
        crossOrigin="anonymous"
        media="print"
        event="load"
        code='this.media = "all"'
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/overlayscrollbars@2.11.0/styles/overlayscrollbars.min.css"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/bootstrap-icons.min.css"
        crossOrigin="anonymous"
      />
      <link rel="icon" type="image/png" href={ADMIN_LOGO_IMAGE} />
      <script
        src="https://cdn.jsdelivr.net/npm/overlayscrollbars@2.11.0/browser/overlayscrollbars.browser.es6.min.js"
        crossOrigin="anonymous"
      />
      <script
        src="https://cdn.jsdelivr.net/npm/@popperjs/core@2.11.8/dist/umd/popper.min.js"
        crossOrigin="anonymous"
      />
      <script
        src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.7/dist/js/bootstrap.min.js"
        crossOrigin="anonymous"
      />
    </div>
  );
}

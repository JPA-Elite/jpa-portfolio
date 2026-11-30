import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { get_admin_context } from "@/lib/admin-context";
import { SessionStore } from "@/security/session";
import { AdminAvatarProvider } from "@/components/admin/AdminAvatarContext";
import { AdminConfirmDeleteModal } from "@/components/admin/AdminConfirmDeleteModal";
import { AdminImagePreviewModal } from "@/components/admin/AdminImagePreviewModal";
import { AdminSessionGuard } from "@/components/admin/AdminSessionGuard";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminVideoPreviewModal } from "@/components/admin/AdminVideoPreviewModal";
import { Clickable } from "@/components/site/Clickable";
import { ToastHost } from "@/components/site/ToastHost";

const FACE_VERIFIED_SESSION_KEY = "face_verified";
const FACE_PATH = "/admin/face-recognition";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await SessionStore.load();
  const user_id = session.get("user_id");

  if (!user_id || session.get("role") !== ROLE_ADMIN) {
    redirect("/admin/login-required");
  }

  const pathname = (await headers()).get("x-pathname") ?? "";
  if (!session.get(FACE_VERIFIED_SESSION_KEY) && pathname !== FACE_PATH) {
    redirect(FACE_PATH);
  }

  const admin = await get_admin_context();

  return (
    <div className="app-wrapper">
      <AdminSessionGuard />
      <AdminAvatarProvider initialAvatar={admin.avatar}>
        <AdminShell username={admin.username} avatar={admin.avatar}>
          {children}
        </AdminShell>
      </AdminAvatarProvider>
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
      <link rel="icon" type="image/png" href="/static/admin/assets/img/AdminLTELogo.png" />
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

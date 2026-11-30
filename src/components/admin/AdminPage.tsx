import type { ReactNode } from "react";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { Clickable } from "@/components/site/Clickable";
import { FlashToasts } from "@/components/admin/FlashToasts";
import { AdminConfirmDeleteModal } from "@/components/admin/AdminConfirmDeleteModal";
import { AdminImagePreviewModal } from "@/components/admin/AdminImagePreviewModal";
import { AdminVideoPreviewModal } from "@/components/admin/AdminVideoPreviewModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminSessionGuard } from "@/components/admin/AdminSessionGuard";
import { AdminAvatarProvider } from "@/components/admin/AdminAvatarContext";
import { ToastHost } from "@/components/site/ToastHost";
import type { FlashMessage } from "@/security/flash";

export function AdminPage({
  page_key,
  pathname,
  title,
  username,
  avatar,
  messages,
  head,
  children,
}: {
  page_key: string;
  pathname: string;
  title: string;
  username: string;
  avatar: string;
  messages: FlashMessage[];
  head?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <title>{title}</title>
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
      <PageStyles page_key={page_key} />
      {head}

      <div className="app-wrapper">
        <AdminSessionGuard />
        <AdminAvatarProvider initialAvatar={avatar}><AdminShell username={username} avatar={avatar} pathname={pathname}>
          {children}
        </AdminShell></AdminAvatarProvider>
        <AdminConfirmDeleteModal />
        <AdminImagePreviewModal />
        <AdminVideoPreviewModal />

        <ToastHost />
        <FlashToasts messages={messages} />
      </div>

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
      <PageScripts page_key={page_key} />
    </>
  );
}

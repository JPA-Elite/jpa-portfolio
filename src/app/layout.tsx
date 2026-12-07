import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { get_locale } from "@/core/locale";
import { SITE_AUTHOR, SITE_METADATA_BASE, SITE_NAME } from "@/constants/site";
import { current_site } from "@/site/domains";

function site_metadata_base(): URL {
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.LANDING_DOMAIN ||
    SITE_METADATA_BASE
  )
    .trim()
    .replace(/\/+$/, "");
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return new URL(SITE_METADATA_BASE);
  }
}

export const metadata: Metadata = {
  metadataBase: site_metadata_base(),
  title: {
    default: SITE_AUTHOR,
    template: "%s",
  },
  applicationName: SITE_NAME,
  authors: [{ name: SITE_AUTHOR }],
  creator: SITE_AUTHOR,
  publisher: SITE_NAME,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const SITE_THEME_SCRIPT = `(function(){try{var saved=localStorage.getItem('theme');var forceLight=false;var theme=forceLight?'light':(saved||'light');document.documentElement.setAttribute('data-theme',theme);}catch(e){}})();`;

const ADMIN_THEME_SCRIPT = `(function(){try{var stored=localStorage.getItem("admin.theme");var theme=stored==="dark"?"dark":"light";if(theme!=="light"&&theme!=="dark"){theme=(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";}document.documentElement.setAttribute("data-bs-theme",theme);}catch(e){}})();`;

const ADMIN_SIDEBAR_SCRIPT = `(function(){try{var stored=localStorage.getItem("admin.sidebar.collapsed");var collapsed=stored==="true";document.body.classList.toggle("sidebar-collapse",collapsed);document.body.classList.toggle("sidebar-open",!collapsed);}catch(e){}})();`;

function body_class_for(pathname: string, site: string): string | undefined {
  if (pathname === "/admin/login") {
    return "hold-transition login-page";
  }
  if (pathname.startsWith("/admin")) {
    return "layout-fixed sidebar-expand-lg sidebar-mini bg-body-tertiary";
  }
  return site === "professional" ? "site-professional" : undefined;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await get_locale();
  const header_store = await headers();
  const pathname = header_store.get("x-pathname") ?? "";
  const is_admin = pathname.startsWith("/admin");
  const site = current_site(header_store.get("host"));

  return (
    <html lang={is_admin ? "en" : locale.replace("_", "-")} suppressHydrationWarning>
      <body className={body_class_for(pathname, site)} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: SITE_THEME_SCRIPT }} />
        {is_admin ? (
          <script dangerouslySetInnerHTML={{ __html: ADMIN_THEME_SCRIPT }} />
        ) : null}
        {children}
        <SpeedInsights />
        {pathname.startsWith("/admin") && pathname !== "/admin/login" ? (
          <script dangerouslySetInnerHTML={{ __html: ADMIN_SIDEBAR_SCRIPT }} />
        ) : null}
      </body>
    </html>
  );
}

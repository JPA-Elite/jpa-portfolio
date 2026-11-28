import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { get_locale } from "@/core/locale";
import { current_site } from "@/site/domains";

export const metadata: Metadata = {
  title: "Joshua Algadipe",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const SITE_THEME_SCRIPT = `(function(){try{var saved=localStorage.getItem('theme');var forceLight=false;var theme=forceLight?'light':(saved||'light');document.documentElement.setAttribute('data-theme',theme);}catch(e){}})();`;

const ADMIN_THEME_SCRIPT = `(function(){try{var stored=localStorage.getItem("admin.theme");var theme=stored==="dark"?"dark":"light";if(theme!=="light"&&theme!=="dark"){theme=(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";}document.documentElement.setAttribute("data-bs-theme",theme);}catch(e){}document.addEventListener("change",function(event){var target=event.target;if(!target||target.id!=="adminThemeToggle"){return;}var next=target.checked?"dark":"light";document.documentElement.setAttribute("data-bs-theme",next);var sidebar=document.getElementById("adminSidebar");if(sidebar){sidebar.setAttribute("data-bs-theme",next);}try{localStorage.setItem("admin.theme",next);}catch(e){}});})();`;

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
    <html lang={is_admin ? "en" : locale} suppressHydrationWarning>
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

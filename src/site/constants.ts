export const PUBLIC_PAGE_PATHS = new Set([
  "/",
  "/profile",
  "/portfolio",
  "/gallery",
  "/vlog",
  "/music",
  "/concern",
  "/donation",
  "/build",
  "/booking",
  "/resume",
  "/add_portfolio_form",
]);

export const PROFESSIONAL_PERSONAL_PATHS = new Set([
  "/vlog",
  "/music",
  "/concern",
  "/donation",
  "/visitors",
]);

export const SHARED_EXACT_PATHS = new Set(["/robots.txt", "/sitemap.xml", "/favicon.ico"]);

export const SHARED_PREFIXES = [
  "/static/",
  "/static",
  "/_vite/",
  "/_vite",
  "/_template_mtime",
  "/api/",
  "/api",
  "/change_language",
];

export const SITE_PROFESSIONAL = "professional";
export const SITE_SOCIAL = "social";
export const SITE_LANDING = "landing";
export const SITE_ADMIN = "admin";
export const SITE_UNKNOWN = "unknown";

export function cleanPath(path: string | null | undefined): string {
  const raw = String(path ?? "").trim();
  if (!raw) {
    return "/";
  }
  const withoutQuery = raw.split("?")[0].split("#")[0];
  if (!withoutQuery.startsWith("/")) {
    return `/${withoutQuery}`;
  }
  return withoutQuery;
}

export function page_site(path: string | null | undefined): string {
  const cleaned = cleanPath(path);
  if (PROFESSIONAL_PERSONAL_PATHS.has(cleaned)) {
    return SITE_SOCIAL;
  }
  return SITE_PROFESSIONAL;
}

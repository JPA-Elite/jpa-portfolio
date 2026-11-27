import { SITE_SOCIAL, current_site } from "@/site/domains";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { BuiltAppService } from "@/Services/BuiltAppService";

export const dynamic = "force-dynamic";

const PUBLIC_PATHS = [
  "/",
  "/portfolio",
  "/gallery",
  "/vlog",
  "/music",
  "/concern",
  "/donation",
  "/build",
];

const PATH_PAGE_KEYS: Record<string, string> = {
  "/portfolio": "portfolio",
  "/gallery": "gallery",
  "/vlog": "vlog",
  "/music": "music",
  "/concern": "concern",
  "/donation": "donation",
  "/build": "build",
};

const PROFESSIONAL_SITEMAP_PAGES = new Set(["portfolio", "build"]);

const PROFESSIONAL_PATHS = Object.keys(PATH_PAGE_KEYS).filter((path) =>
  PROFESSIONAL_SITEMAP_PAGES.has(PATH_PAGE_KEYS[path]),
);

const APP_DETAILS_PREFIX = "/apps/";

async function active_built_app_slugs(): Promise<string[]> {
  try {
    const service = new BuiltAppService(new BuiltAppRepository());
    const apps = await service.get_active_built_apps();
    return apps
      .map((built_app) => String(built_app.slug || "").trim().toLowerCase())
      .filter((slug) => slug.length > 0);
  } catch {
    return [];
  }
}

async function built_app_paths(): Promise<string[]> {
  const slugs = await active_built_app_slugs();
  return slugs.map((slug) => `${APP_DETAILS_PREFIX}${encodeURIComponent(slug)}`);
}

function request_base(request: Request): string {
  const url = new URL(request.url);
  const forwarded_proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const scheme = forwarded_proto || url.protocol.replace(":", "") || "https";
  const host = (request.headers.get("host") || url.host || "").trim().toLowerCase();
  if (!host) {
    return "";
  }
  return `${scheme}://${host}`.replace(/\/+$/, "");
}

function config_base(request: Request): string {
  const base = request_base(request);
  if (base) {
    return base;
  }
  const landing = (process.env.LANDING_DOMAIN || "jpastack.com").trim().toLowerCase();
  return `https://${landing}`.replace(/\/+$/, "");
}

export async function GET(request: Request) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const base = config_base(request);
  const host = request.headers.get("host") || new URL(request.url).host;
  const site = current_site(host);
  const app_paths = await built_app_paths();
  const paths = site === SITE_SOCIAL ? [...PUBLIC_PATHS, ...app_paths] : [...PROFESSIONAL_PATHS, ...app_paths];

  const entries = paths
    .map(
      (path) => `        <url>
            <loc>${base}${path}</loc>
            <lastmod>${lastmod}</lastmod>
        </url>`,
    )
    .join("\n");

  const sitemap_xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
    </urlset>`;

  return new Response(sitemap_xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

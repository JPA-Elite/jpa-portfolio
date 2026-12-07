import {
  SITE_PROFESSIONAL,
  SITE_SOCIAL,
  current_site,
  get_domain_config,
} from "@/site/domains";
import { SITE_DOMAINS } from "@/constants/site";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { BuiltAppService } from "@/Services/BuiltAppService";

export const dynamic = "force-dynamic";

const PROFESSIONAL_PATHS = ["/portfolio", "/gallery", "/build"];

const SOCIAL_PATHS = ["/vlog", "/music", "/concern", "/donation"];

const APP_DETAILS_PREFIX = "/apps/";

async function built_app_paths(): Promise<string[]> {
  try {
    const service = new BuiltAppService(new BuiltAppRepository());
    const apps = await service.get_active_built_apps();
    return apps
      .map((built_app) => String(built_app.slug || "").trim().toLowerCase())
      .filter((slug) => slug.length > 0)
      .map((slug) => `${APP_DETAILS_PREFIX}${encodeURIComponent(slug)}`);
  } catch {
    return [];
  }
}

function fallback_origin(request: Request): string {
  const url = new URL(request.url);
  const forwarded_proto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const scheme = forwarded_proto || url.protocol.replace(":", "") || "https";
  const host = (request.headers.get("host") || url.host || "").trim().toLowerCase();
  if (!host) {
    return "";
  }
  return `${scheme}://${host}`.replace(/\/+$/, "");
}

function canonical_origin(request: Request, site: string): string {
  const config = get_domain_config();
  const configured =
    site === SITE_SOCIAL
      ? config.social_domain
      : site === SITE_PROFESSIONAL
        ? config.professional_domain
        : "";
  if (configured) {
    return `https://${configured}`.replace(/\/+$/, "");
  }
  const fallback = fallback_origin(request);
  if (fallback) {
    return fallback;
  }
  const landing = (process.env.LANDING_DOMAIN || SITE_DOMAINS.landing.production)
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
  return `https://${landing}`;
}

export async function GET(request: Request) {
  const host = request.headers.get("host") || new URL(request.url).host;
  const site = current_site(host) === SITE_SOCIAL ? SITE_SOCIAL : SITE_PROFESSIONAL;
  const base = canonical_origin(request, site);
  const paths =
    site === SITE_SOCIAL ? SOCIAL_PATHS : [...PROFESSIONAL_PATHS, ...(await built_app_paths())];

  const entries = paths
    .map(
      (path) => `    <url>
        <loc>${base}${path}</loc>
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

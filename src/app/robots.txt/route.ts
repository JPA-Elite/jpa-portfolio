import { SITE_PROFESSIONAL, SITE_SOCIAL, current_site, get_domain_config } from "@/site/domains";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  const site = current_site(host);
  const config = get_domain_config();
  const configured =
    site === SITE_PROFESSIONAL
      ? config.professional_domain
      : site === SITE_SOCIAL
        ? config.social_domain
        : "";
  let base = configured
    ? `https://${configured}`
    : `${url.protocol}//${url.host}`.replace(/\/+$/, "");
  const [scheme, plain_host] = base.split("://");
  if (scheme && plain_host && plain_host.toLowerCase().startsWith("www.")) {
    base = `${scheme}://${plain_host.slice(4)}`;
  }

  const lines = [
    "User-agent: *",
    "Allow: /",
    "Allow: /api/media/",
    "Disallow: /admin",
    "Disallow: /api/",
  ];
  if (base) {
    lines.push(`Sitemap: ${base}/sitemap.xml`);
  }

  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  let base = `${url.protocol}//${url.host}`.replace(/\/+$/, "");
  const [scheme, host] = base.split("://");
  if (scheme && host && host.toLowerCase().startsWith("www.")) {
    base = `${scheme}://${host.slice(4)}`;
  }

  const lines = ["User-agent: *", "Allow: /", "Disallow: /admin", "Disallow: /api/"];
  if (base) {
    lines.push(`Sitemap: ${base}/sitemap.xml`);
  }

  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

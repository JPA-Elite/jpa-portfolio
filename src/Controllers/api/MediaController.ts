import { HTTPStatus } from "@/core/configurations";
import { CLOUDINARY_HOST } from "@/constants/cloudinary";
import { MediaRequest } from "@/Requests/api/MediaRequest";
import { validated_data } from "@/Controllers/api/validation";
import { is_local_host, normalize_host } from "@/site/domains";

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 30000;
const MAX_CACHE_SECONDS = 86400;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const COPIED_HEADERS = [
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
];

function configured_cloud_name(): string {
  return (process.env.CLOUDINARY_CLOUD_NAME ?? "").trim();
}

function allowed_hosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const candidates = [
    process.env.LANDING_DOMAIN,
    process.env.PROFESSIONAL_DOMAIN,
    process.env.SOCIAL_DOMAIN,
    process.env.ADMIN_DOMAIN,
  ];
  for (const candidate of candidates) {
    const host = normalize_host(candidate ?? "");
    if (host) {
      hosts.add(host);
    }
  }
  const request_host = normalize_host(new URL(request.url).host);
  if (request_host) {
    hosts.add(request_host);
  }
  return hosts;
}

function referer_allowed(request: Request): boolean {
  const referer = request.headers.get("referer");
  if (!referer) {
    return true;
  }
  let url: URL;
  try {
    url = new URL(referer);
  } catch {
    return false;
  }
  const host = normalize_host(url.host);
  if (!host) {
    return false;
  }
  if (is_local_host(host)) {
    return true;
  }
  const allowed = allowed_hosts(request);
  if (allowed.has(host)) {
    return true;
  }
  for (const candidate of allowed) {
    if (host.endsWith(`.${candidate}`)) {
      return true;
    }
  }
  return false;
}

function wants_auto_format(path: string): boolean {
  return /(?:^|[?&])f_auto(?:[,&]|$)/.test(path);
}

function download_filename(path: string): string {
  const clean = path.split("?")[0];
  const raw = clean.split("/").pop() ?? "media";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    void 0;
  }
  const safe = decoded.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return safe || "media";
}

function path_extension(path: string): string {
  const clean = path.split("?")[0].split("#")[0];
  const raw = clean.split("/").pop() ?? "";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    void 0;
  }
  const dot = decoded.lastIndexOf(".");
  const extension = dot > 0 ? decoded.slice(dot + 1).toLowerCase() : "";
  return /^[a-z0-9]{1,8}$/.test(extension) ? extension : "";
}

function attachment_names(
  path: string,
  name: string,
): { fallback: string; utf8: string } | null {
  const title = name.trim();
  if (!title) {
    return null;
  }
  const extension = path_extension(path);
  let stem = title.replace(/\s+/g, "_").replace(/[\u0000-\u001f\u007f]/g, "_");
  if (extension && stem.toLowerCase().endsWith(`.${extension}`)) {
    stem = stem.slice(0, -(extension.length + 1));
  }
  if (!stem) {
    stem = "media";
  }
  const utf8 = extension ? `${stem}.${extension}` : stem;
  const fallback_stem = stem
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._]+/, "")
    .slice(0, 80) || "media";
  return {
    fallback: extension ? `${fallback_stem}.${extension}` : fallback_stem,
    utf8,
  };
}

async function fetch_upstream(
  url: string,
  headers: Record<string, string>,
): Promise<Response | null> {
  const cloud_name = configured_cloud_name();
  let current = url;
  for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(current, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      return null;
    }
    if (!REDIRECT_STATUSES.has(response.status)) {
      return response;
    }
    const location = response.headers.get("location");
    if (!location) {
      return null;
    }
    let next: URL;
    try {
      next = new URL(location, current);
    } catch {
      return null;
    }
    if (next.hostname.toLowerCase() !== CLOUDINARY_HOST) {
      return null;
    }
    if (cloud_name && !next.pathname.startsWith(`/${cloud_name}/`)) {
      return null;
    }
    current = next.toString();
  }
  return null;
}

export async function media_route(request: Request, token: string): Promise<Response> {
  const result = new MediaRequest().validated_token(token ?? "");
  if (result[1]) {
    return new Response(null, { status: result[2] });
  }
  if (!referer_allowed(request)) {
    return new Response(null, { status: HTTPStatus.FORBIDDEN });
  }
  const cloud_name = configured_cloud_name();
  if (!cloud_name) {
    return new Response(null, { status: HTTPStatus.NOT_FOUND });
  }

  const data = validated_data(result);
  const path = String(data.path ?? "");
  const expires = Number(data.expires ?? 0);
  const download = new URL(request.url).searchParams.get("download") === "1";

  const upstream_headers: Record<string, string> = { "Accept-Encoding": "identity" };
  const range = request.headers.get("range");
  if (range) {
    upstream_headers.Range = range;
  }
  const accept = request.headers.get("accept");
  if (accept && wants_auto_format(path)) {
    upstream_headers.Accept = accept;
  }
  const if_none_match = request.headers.get("if-none-match");
  if (if_none_match) {
    upstream_headers["If-None-Match"] = if_none_match;
  }
  const if_modified_since = request.headers.get("if-modified-since");
  if (if_modified_since) {
    upstream_headers["If-Modified-Since"] = if_modified_since;
  }

  const upstream = await fetch_upstream(
    `https://${CLOUDINARY_HOST}/${cloud_name}/${path}`,
    upstream_headers,
  );
  if (!upstream) {
    return new Response(null, { status: HTTPStatus.BAD_GATEWAY });
  }
  if (upstream.status === HTTPStatus.NOT_FOUND) {
    return new Response(null, { status: HTTPStatus.NOT_FOUND });
  }
  if (upstream.status !== HTTPStatus.NOT_MODIFIED && !upstream.ok) {
    return new Response(null, { status: HTTPStatus.BAD_GATEWAY });
  }

  const headers = new Headers();
  for (const name of COPIED_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  const remaining = Math.max(0, expires - Math.floor(Date.now() / 1000));
  const max_age = Math.min(remaining, MAX_CACHE_SECONDS);
  headers.set(
    "cache-control",
    max_age > 0
      ? `public, max-age=${max_age}, s-maxage=${max_age}, stale-while-revalidate=3600`
      : "no-store",
  );
  headers.set("x-content-type-options", "nosniff");
  if (accept && wants_auto_format(path)) {
    headers.set("vary", "accept");
  }

  if (upstream.status === HTTPStatus.NOT_MODIFIED) {
    return new Response(null, { status: HTTPStatus.NOT_MODIFIED, headers });
  }

  headers.set(
    "content-type",
    upstream.headers.get("content-type") ?? "application/octet-stream",
  );
  const content_encoding = upstream.headers.get("content-encoding");
  const content_length = upstream.headers.get("content-length");
  if (content_length && !content_encoding) {
    headers.set("content-length", content_length);
  }
  if (download) {
    const names = attachment_names(path, String(data.name ?? ""));
    headers.set(
      "content-disposition",
      names
        ? `attachment; filename="${names.fallback}"; filename*=UTF-8''${encodeURIComponent(names.utf8).replace(/'/g, "%27")}`
        : `attachment; filename="${download_filename(path)}"`,
    );
  }

  const body = request.method === "HEAD" ? null : upstream.body;
  return new Response(body, { status: upstream.status, headers });
}

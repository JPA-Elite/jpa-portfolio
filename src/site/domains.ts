import { ip_address_parse } from "@/utils/ip";

export const LOCAL_HOST_SUFFIXES = [
  ".local",
  ".localhost",
  ".localdomain",
  ".test",
  ".invalid",
  ".example",
  ".internal",
  ".intranet",
  ".lan",
  ".home",
  ".home.arpa",
  ".corp",
];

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

export type SiteKind =
  | typeof SITE_PROFESSIONAL
  | typeof SITE_SOCIAL
  | typeof SITE_LANDING
  | typeof SITE_ADMIN
  | typeof SITE_UNKNOWN;

export type DomainConfig = {
  landing_domain: string;
  professional_domain: string;
  social_domain: string;
  admin_domain: string;
  routing_enabled: boolean;
};

function env_bool_value(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null) {
    return fallback;
  }
  return ["1", "true", "yes", "on"].includes(String(raw).trim().toLowerCase());
}

export function normalize_host(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value).trim().toLowerCase();
  if (!text) {
    return "";
  }
  if (text.includes("://")) {
    text = text.split("://", 2)[1];
  }
  text = text.split("/", 1)[0];
  text = text.split("@").pop() ?? text;
  if (text.startsWith("[")) {
    const end = text.indexOf("]");
    if (end !== -1) {
      return text.slice(0, end + 1).trim().replace(/\.+$/, "");
    }
  }
  if ((text.match(/:/g) ?? []).length === 1) {
    const [host_part, port_part] = text.split(":");
    if (/^\d+$/.test(port_part ?? "")) {
      text = host_part;
    }
  }
  return text.trim().replace(/\.+$/, "");
}

export function is_local_host(host: unknown): boolean {
  const normalized = normalize_host(host);
  if (!normalized) {
    return true;
  }
  if (["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(normalized)) {
    return true;
  }
  if (LOCAL_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) {
    return true;
  }
  const address_text = normalized.replace(/^\[|\]$/g, "");
  const parsed = ip_address_parse(address_text);
  if (parsed === null) {
    return !normalized.includes(".");
  }
  return !parsed;
}

export function should_track_visit(host: unknown): boolean {
  return !is_local_host(host);
}

export function split_host_port(value: unknown): [string, string] {
  let text = String(value ?? "").trim();
  if (!text) {
    return ["", ""];
  }
  if (text.includes("@")) {
    text = text.split("@").pop() ?? text;
  }
  if (text.startsWith("[")) {
    const end = text.indexOf("]");
    if (end === -1) {
      return [text.toLowerCase(), ""];
    }
    const host = text.slice(0, end + 1);
    const rest = text.slice(end + 1);
    if (rest.startsWith(":") && /^\d+$/.test(rest.slice(1))) {
      return [host.toLowerCase(), rest.slice(1)];
    }
    return [host.toLowerCase(), ""];
  }
  if ((text.match(/:/g) ?? []).length === 1) {
    const [host_part, port_part] = text.split(":");
    if (/^\d+$/.test(port_part ?? "") && host_part) {
      return [host_part.trim().toLowerCase().replace(/\.+$/, ""), port_part];
    }
  }
  return [text.trim().toLowerCase().replace(/\.+$/, ""), ""];
}

export function get_domain_config(): DomainConfig {
  return {
    landing_domain: normalize_host(process.env.LANDING_DOMAIN ?? ""),
    professional_domain: normalize_host(process.env.PROFESSIONAL_DOMAIN ?? ""),
    social_domain: normalize_host(process.env.SOCIAL_DOMAIN ?? ""),
    admin_domain: normalize_host(process.env.ADMIN_DOMAIN ?? ""),
    routing_enabled: env_bool_value(process.env.DOMAIN_ROUTING_ENABLED, true),
  };
}

export function content_host(config?: DomainConfig, path = ""): string {
  const cfg = config ?? get_domain_config();
  const clean_path = `/${String(path ?? "").replace(/^\/+|\/+$/g, "")}`;
  if (PROFESSIONAL_PERSONAL_PATHS.has(clean_path)) {
    return cfg.social_domain || "";
  }
  return cfg.professional_domain || "";
}

export function landing_hosts(config?: DomainConfig): Set<string> {
  const cfg = config ?? get_domain_config();
  const hosts = new Set<string>();
  for (const key of ["landing_domain", "professional_domain", "social_domain"] as const) {
    const value = (cfg[key] || "").trim().toLowerCase();
    if (value) {
      hosts.add(value);
    }
  }
  return hosts;
}

function same_site_host(host: string, configured: string): boolean {
  if (!host || !configured) {
    return false;
  }
  if (host === configured) {
    return true;
  }
  return host.replace(/^www\./, "") === configured.replace(/^www\./, "");
}

export function current_site(host?: string | null): SiteKind {
  const normalized = normalize_host(host ?? "");
  if (!normalized) {
    return SITE_UNKNOWN;
  }
  const cfg = get_domain_config();
  if (same_site_host(normalized, cfg.professional_domain)) {
    return SITE_PROFESSIONAL;
  }
  if (same_site_host(normalized, cfg.admin_domain)) {
    return SITE_ADMIN;
  }
  if (same_site_host(normalized, cfg.social_domain)) {
    return SITE_SOCIAL;
  }
  if (same_site_host(normalized, cfg.landing_domain)) {
    return SITE_LANDING;
  }
  return SITE_UNKNOWN;
}

export function is_admin_path(path: string | null | undefined): boolean {
  if (!path) {
    return false;
  }
  return path === "/admin" || path.startsWith("/admin/");
}

export function page_site(path: string | null | undefined): SiteKind {
  const clean_path = `/${String(path ?? "").replace(/^\/+|\/+$/g, "")}`;
  if (is_admin_path(clean_path)) {
    return SITE_ADMIN;
  }
  if (PROFESSIONAL_PERSONAL_PATHS.has(clean_path)) {
    return SITE_SOCIAL;
  }
  return SITE_PROFESSIONAL;
}

export function is_shared_path(path: string | null | undefined): boolean {
  if (!path) {
    return false;
  }
  if (SHARED_EXACT_PATHS.has(path)) {
    return true;
  }
  for (const prefix of SHARED_PREFIXES) {
    if (path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)) {
      return true;
    }
    if (path.startsWith(prefix) && ["/static", "/_vite", "/api"].includes(prefix)) {
      return true;
    }
  }
  return false;
}

export function is_public_page(path: string | null | undefined): boolean {
  if (!path) {
    return false;
  }
  return PUBLIC_PAGE_PATHS.has(path);
}

export function build_cross_host_url(
  target_host: string,
  path: string,
  query_string = "",
  scheme = "http",
  port = "",
): string | null {
  const target = normalize_host(target_host);
  if (!target) {
    return null;
  }
  let clean_path = path;
  if (!clean_path || !clean_path.startsWith("/")) {
    clean_path = `/${clean_path ?? ""}`;
  }
  let host_with_port = target;
  const clean_port = String(port ?? "").trim();
  if (clean_port && !target.includes(":") && !["80", "443"].includes(clean_port)) {
    host_with_port = `${target}:${clean_port}`;
  }
  const query = String(query_string ?? "").replace(/^\?/, "");
  const use_scheme = (scheme || "http").trim().toLowerCase() || "http";
  if (query) {
    return `${use_scheme}://${host_with_port}${clean_path}?${query}`;
  }
  return `${use_scheme}://${host_with_port}${clean_path}`;
}

export function resolve_professional_redirect(
  host: string,
  path: string,
  scheme = "http",
  method = "GET",
): string | null {
  if (method !== "GET" && method !== "HEAD") {
    return null;
  }
  const cfg = get_domain_config();
  if (!cfg.routing_enabled) {
    return null;
  }
  const [normalized, port] = split_host_port(host);
  const professional = cfg.professional_domain || "";
  if (!professional || normalized !== professional) {
    return null;
  }
  const clean_path = `/${String(path ?? "").replace(/^\/+|\/+$/g, "")}`;
  if (PROFESSIONAL_PERSONAL_PATHS.has(clean_path)) {
    return build_cross_host_url(professional, "/", "", scheme, port);
  }
  if (is_admin_path(clean_path)) {
    const admin = cfg.admin_domain || "";
    if (admin && admin !== professional) {
      return build_cross_host_url(professional, "/", "", scheme, port);
    }
  }
  return null;
}

export function resolve_domain_redirect(
  host: string,
  path: string,
  query_string = "",
  scheme = "http",
  method = "GET",
): string | null {
  const cfg = get_domain_config();
  if (!cfg.routing_enabled) {
    return null;
  }
  const [normalized, port] = split_host_port(host);
  if (!normalized) {
    return null;
  }
  const clean_path = `/${String(path ?? "").replace(/^\/+|\/+$/g, "")}`;
  const landings = landing_hosts(cfg);
  const landing = cfg.landing_domain || "";
  const professional = cfg.professional_domain || "";
  const social = cfg.social_domain || "";
  const admin = cfg.admin_domain || "";
  const is_www = normalized.startsWith("www.");
  const canonical_host = is_www ? normalized.replace(/^www\./, "") : normalized;
  const is_known = landings.has(canonical_host) || (admin !== "" && canonical_host === admin);
  if (!is_known) {
    return null;
  }
  if (is_shared_path(path)) {
    return null;
  }
  if (is_www) {
    const professional_host = port ? `${canonical_host}:${port}` : canonical_host;
    const professional_redirect = resolve_professional_redirect(
      professional_host,
      path,
      scheme,
      method,
    );
    if (professional_redirect) {
      return professional_redirect;
    }
  }
  if (landings.has(canonical_host) && is_admin_path(path)) {
    if (admin && admin !== canonical_host) {
      return build_cross_host_url(admin, path, query_string, scheme, port);
    }
    return null;
  }
  if (landing && canonical_host === landing && landing !== social && professional) {
    const target = PROFESSIONAL_PERSONAL_PATHS.has(clean_path) ? social : professional;
    if (target && target !== canonical_host) {
      return build_cross_host_url(target, path, query_string, scheme, port);
    }
    return null;
  }
  if (admin && canonical_host === admin && is_public_page(path)) {
    const canonical = content_host(cfg, path);
    if (canonical && canonical !== canonical_host) {
      return build_cross_host_url(canonical, path, query_string, scheme, port);
    }
    return null;
  }
  if (is_www) {
    return build_cross_host_url(canonical_host, path, query_string, scheme, port);
  }
  return null;
}

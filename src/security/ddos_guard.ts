import { cache } from "@/lib/cache";
import { HTTPStatus, envBool, envInt } from "@/core/configurations";

const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function normalize_ip(candidate: string | null | undefined): string | null {
  if (!candidate) {
    return null;
  }

  let value = candidate.trim();
  if (!value) {
    return null;
  }

  if (value.startsWith("[") && value.includes("]")) {
    value = value.slice(1, value.indexOf("]"));
  }

  if (value.split(":").length === 2 && value.includes(".")) {
    value = value.split(":")[0].trim();
  }

  const ipv4 = value.match(IPV4_PATTERN);
  if (ipv4) {
    const octets = [ipv4[1], ipv4[2], ipv4[3], ipv4[4]].map((part) => Number.parseInt(part, 10));
    if (octets.some((octet) => octet > 255)) {
      return null;
    }
    return octets.join(".");
  }

  if (value.includes(":")) {
    const lowered = value.toLowerCase();
    if (/^[0-9a-f:]+$/.test(lowered) && lowered.includes(":")) {
      return lowered;
    }
    return null;
  }

  return null;
}

export function get_request_ip(headers: Record<string, string>, remote_addr: string | null = null): string {
  const headerNames = ["cf-connecting-ip", "true-client-ip", "x-real-ip"];
  for (const name of headerNames) {
    const normalized = normalize_ip(headers[name]);
    if (normalized) {
      return normalized;
    }
  }

  const forwarded_for = headers["x-forwarded-for"] ?? "";
  if (forwarded_for) {
    for (const part of forwarded_for.split(",")) {
      const normalized = normalize_ip(part);
      if (normalized) {
        return normalized;
      }
    }
  }

  return normalize_ip(remote_addr) ?? "0.0.0.0";
}

export async function request_key(ip_address: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip_address));
  const hex = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return hex.slice(0, 24);
}

export type RateLimitRule = {
  name: string;
  limit: number;
  window_seconds: number;
  path_prefixes: string[];
  methods?: string[] | null;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retry_after: number;
  reset_seconds: number;
  count: number;
};

export function rule_matches(rule: RateLimitRule, method: string, path: string): boolean {
  if (rule.methods && rule.methods.length) {
    const allowed = rule.methods.map((m) => m.toUpperCase());
    if (!allowed.includes((method || "GET").toUpperCase())) {
      return false;
    }
  }
  const request_path = path || "/";
  return rule.path_prefixes.some((prefix) => request_path.startsWith(prefix));
}

export class SimpleRateLimiter {
  async consume(rule: RateLimitRule, subject_key: string): Promise<RateLimitResult> {
    const now = Math.floor(Date.now() / 1000);
    const bucket = Math.floor(now / rule.window_seconds);
    const cache_key = `rl:${rule.name}:${bucket}:${subject_key}`;
    const expires_in = Math.max(1, rule.window_seconds - (now % rule.window_seconds));

    const current = await cache.get(cache_key);
    const parsed = Number.parseInt(String(current ?? 0), 10);
    let count = Number.isNaN(parsed) ? 0 : parsed;

    count += 1;
    await cache.set(cache_key, count, rule.window_seconds + 2);

    const remaining = Math.max(0, rule.limit - count);
    const allowed = count <= rule.limit;
    const retry_after = allowed ? 0 : expires_in;

    return {
      allowed,
      limit: rule.limit,
      remaining,
      retry_after,
      reset_seconds: expires_in,
      count,
    };
  }
}

export function is_exempt_request(method: string, path: string): boolean {
  if ((method || "GET").toUpperCase() === "OPTIONS") {
    return true;
  }
  const request_path = path || "/";
  if (request_path.startsWith("/static/")) {
    return true;
  }
  if (request_path === "/favicon.ico") {
    return true;
  }
  return false;
}

export function default_rules(): RateLimitRule[] {
  return [
    {
      name: "global_burst",
      limit: envInt("DDOS_GUARD_GLOBAL_BURST_LIMIT", 80),
      window_seconds: envInt("DDOS_GUARD_GLOBAL_BURST_WINDOW", 10),
      path_prefixes: ["/"],
    },
    {
      name: "global_sustained",
      limit: envInt("DDOS_GUARD_GLOBAL_SUSTAINED_LIMIT", 900),
      window_seconds: envInt("DDOS_GUARD_GLOBAL_SUSTAINED_WINDOW", 300),
      path_prefixes: ["/"],
    },
    {
      name: "media_proxy_burst",
      limit: envInt("DDOS_GUARD_MEDIA_BURST_LIMIT", 12),
      window_seconds: envInt("DDOS_GUARD_MEDIA_BURST_WINDOW", 10),
      path_prefixes: ["/api/proxy-audio", "/api/download_song"],
      methods: ["GET"],
    },
    {
      name: "media_proxy_sustained",
      limit: envInt("DDOS_GUARD_MEDIA_SUSTAINED_LIMIT", 120),
      window_seconds: envInt("DDOS_GUARD_MEDIA_SUSTAINED_WINDOW", 300),
      path_prefixes: ["/api/proxy-audio", "/api/download_song"],
      methods: ["GET"],
    },
    {
      name: "engagement_write_burst",
      limit: envInt("DDOS_GUARD_ENGAGEMENT_BURST_LIMIT", 10),
      window_seconds: envInt("DDOS_GUARD_ENGAGEMENT_BURST_WINDOW", 10),
      path_prefixes: [
        "/api/gallery-like",
        "/api/vlog-like",
        "/api/gallery-comments",
        "/api/vlog-comments",
      ],
      methods: ["POST"],
    },
    {
      name: "engagement_write_sustained",
      limit: envInt("DDOS_GUARD_ENGAGEMENT_SUSTAINED_LIMIT", 120),
      window_seconds: envInt("DDOS_GUARD_ENGAGEMENT_SUSTAINED_WINDOW", 300),
      path_prefixes: [
        "/api/gallery-like",
        "/api/vlog-like",
        "/api/gallery-comments",
        "/api/vlog-comments",
      ],
      methods: ["POST"],
    },
    {
      name: "admin_login",
      limit: envInt("DDOS_GUARD_ADMIN_LOGIN_LIMIT", 8),
      window_seconds: envInt("DDOS_GUARD_ADMIN_LOGIN_WINDOW", 300),
      path_prefixes: ["/admin/login"],
      methods: ["POST"],
    },
  ];
}

export function is_api_request(path: string): boolean {
  const request_path = path || "/";
  return request_path.startsWith("/api/") || request_path.startsWith("/admin/api/");
}

export function build_429_response(limit_name: string, result: RateLimitResult): Response {
  const message = "Too many requests. Please retry shortly.";

  const payload = is_api_request("/")
    ? { error: "rate_limit_exceeded", message, retry_after_seconds: result.retry_after }
    : {
        error: "rate_limit_exceeded",
        message,
        limit: limit_name,
        retry_after_seconds: result.retry_after,
      };

  return new Response(JSON.stringify(payload), {
    status: HTTPStatus.TOO_MANY_REQUESTS,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": String(result.retry_after || 1),
      "X-RateLimit-Limit": String(result.limit),
      "X-RateLimit-Remaining": String(result.remaining),
      "X-RateLimit-Reset": String(result.reset_seconds),
    },
  });
}

const limiter = new SimpleRateLimiter();
const rules = default_rules();

export async function guard_request(request: Request): Promise<Response | null> {
  if (!envBool("DDOS_GUARD_ENABLED", true)) {
    return null;
  }

  const url = new URL(request.url);
  const path = url.pathname;

  if (is_exempt_request(request.method, path)) {
    return null;
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const subject_key = await request_key(get_request_ip(headers));

  for (const rule of rules) {
    if (!rule_matches(rule, request.method, path)) {
      continue;
    }

    const result = await limiter.consume(rule, subject_key);
    if (!result.allowed) {
      return build_429_response(rule.name, result);
    }
  }

  return null;
}

export const PERMISSIONS_POLICY_PATHS = new Set([
  "/admin/settings",
  "/admin/face-recognition",
  "/admin/login",
]);

export function apply_security_headers(path: string, headers: Headers): void {
  if (!headers.has("X-Content-Type-Options")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  if (!headers.has("X-Frame-Options")) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  if (PERMISSIONS_POLICY_PATHS.has(path)) {
    headers.set("Permissions-Policy", "camera=(self)");
  } else if (!headers.has("Permissions-Policy")) {
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  }
}

export function security_headers(path: string, response: Response): Response {
  const headers = new Headers(response.headers);
  apply_security_headers(path, headers);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

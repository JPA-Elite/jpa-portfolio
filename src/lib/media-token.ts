import crypto from "node:crypto";
import { envBool, envInt } from "@/core/configurations";

const TOKEN_VERSION = 1;
const BUCKET_SECONDS = 3600;
const DAY_SECONDS = 86400;
const DEFAULT_TTL_SECONDS = 30 * DAY_SECONDS;
const MIN_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 90 * DAY_SECONDS;
const MAX_TOKEN_LENGTH = 2048;
const MAX_PATH_LENGTH = 1024;
const MAX_DOWNLOAD_NAME_LENGTH = 120;
const ALLOWED_PREFIXES = ["image/upload/", "video/upload/", "raw/upload/"];

export type MediaTokenPayload = {
  path: string;
  expires: number;
  name?: string;
};

export type MediaTokenOptions = {
  ttl_seconds?: number;
  download_name?: string;
};

function media_secret(): string {
  return (process.env.MEDIA_TOKEN_SECRET ?? "").trim();
}

function default_ttl_seconds(): number {
  const value = envInt("MEDIA_URL_TTL_SECONDS", DEFAULT_TTL_SECONDS);
  return Math.min(Math.max(value, MIN_TTL_SECONDS), MAX_TTL_SECONDS);
}

function token_signature(encoded_payload: string): string {
  return crypto
    .createHmac("sha256", media_secret())
    .update(encoded_payload)
    .digest("base64url");
}

function token_expiry(now_ms: number, ttl_seconds: number): number {
  const bucket_start = Math.floor(now_ms / 1000 / BUCKET_SECONDS) * BUCKET_SECONDS;
  return bucket_start + BUCKET_SECONDS + ttl_seconds;
}

export function is_allowed_media_path(path: unknown): boolean {
  if (typeof path !== "string") {
    return false;
  }
  const value = path.trim();
  if (!value || value.length > MAX_PATH_LENGTH) {
    return false;
  }
  if (value.startsWith("/") || value.includes("\\") || value.includes("..")) {
    return false;
  }
  if (value.includes("://") || /[\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }
  return ALLOWED_PREFIXES.some((prefix) => value.startsWith(prefix));
}

function clean_download_name(name: unknown): string {
  if (typeof name !== "string") {
    return "";
  }
  return name
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, MAX_DOWNLOAD_NAME_LENGTH);
}

export function create_media_token(
  path: string,
  options: MediaTokenOptions = {},
): string | null {
  if (!media_secret() || !is_allowed_media_path(path)) {
    return null;
  }
  const requested_ttl = options.ttl_seconds ?? default_ttl_seconds();
  const ttl_seconds = Math.min(Math.max(requested_ttl, MIN_TTL_SECONDS), MAX_TTL_SECONDS);
  const name = clean_download_name(options.download_name);
  const payload: Record<string, unknown> = {
    v: TOKEN_VERSION,
    p: path,
    e: token_expiry(Date.now(), ttl_seconds),
  };
  if (name) {
    payload.n = name;
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${token_signature(encoded)}`;
}

export function read_media_token(token: string): MediaTokenPayload | null {
  if (!media_secret() || typeof token !== "string") {
    return null;
  }
  const value = token.trim();
  if (!value || value.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  const parts = value.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, provided] = parts;
  if (!encoded || !provided) {
    return null;
  }
  const expected = token_signature(encoded);
  const provided_buffer = Buffer.from(provided, "utf8");
  const expected_buffer = Buffer.from(expected, "utf8");
  if (provided_buffer.length !== expected_buffer.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(provided_buffer, expected_buffer)) {
    return null;
  }
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!parsed || parsed.v !== TOKEN_VERSION) {
    return null;
  }
  if (!is_allowed_media_path(parsed.p)) {
    return null;
  }
  if (typeof parsed.e !== "number" || !Number.isFinite(parsed.e)) {
    return null;
  }
  if (parsed.e * 1000 <= Date.now()) {
    return null;
  }
  const name = clean_download_name(parsed.n);
  return name
    ? { path: String(parsed.p), expires: parsed.e, name }
    : { path: String(parsed.p), expires: parsed.e };
}

export function media_proxy_enabled(): boolean {
  return envBool("MEDIA_PROXY_ENABLED", true);
}

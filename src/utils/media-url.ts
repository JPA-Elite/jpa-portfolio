import { create_media_token, is_allowed_media_path, media_proxy_enabled, type MediaTokenOptions } from "@/lib/media-token";
import { CLOUDINARY_HOST } from "@/constants/cloudinary";

const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "mov",
  "avi",
  "mkv",
  "webm",
  "flv",
  "wmv",
  "mpeg",
  "mpg",
  "3gp",
]);

function media_extension(path: string): string {
  const clean = path.split("?")[0].split("#")[0];
  return (clean.split(".").pop() ?? "").toLowerCase();
}

function configured_cloud_name(): string {
  return (process.env.CLOUDINARY_CLOUD_NAME ?? "").trim();
}

export function cloudinary_media_path(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const value = raw.trim();
  if (!value) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (url.hostname.toLowerCase() !== CLOUDINARY_HOST) {
    return null;
  }
  const cloud_name = configured_cloud_name();
  if (!cloud_name) {
    return null;
  }
  const segments = url.pathname.replace(/^\/+/, "").split("/");
  if (segments[0] !== cloud_name) {
    return null;
  }
  const path = segments.slice(1).join("/");
  if (!path) {
    return null;
  }
  return `${path}${url.search}`;
}

export function is_proxyable_cloudinary_url(raw: unknown): boolean {
  const path = cloudinary_media_path(raw);
  return Boolean(path && is_allowed_media_path(path));
}

export function media_src(raw: unknown, options: MediaTokenOptions = {}): string {
  if (typeof raw !== "string") {
    return "";
  }
  const value = raw.trim();
  if (!value) {
    return "";
  }
  if (!media_proxy_enabled()) {
    return value;
  }
  const path = cloudinary_media_path(value);
  if (!path) {
    return value;
  }
  const token = create_media_token(path, options);
  if (!token) {
    return value;
  }
  const extension = media_extension(path);
  if (VIDEO_EXTENSIONS.has(extension)) {
    return `/api/media/${token}?ext=${extension}`;
  }
  return `/api/media/${token}`;
}

export function media_src_or_null(raw: unknown, options: MediaTokenOptions = {}): string | null {
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  return media_src(raw, options);
}

export function absolute_media_src(
  raw: unknown,
  origin: string,
  options: MediaTokenOptions = {},
): string {
  const src = media_src(raw, options);
  if (!src) {
    return "";
  }
  if (/^https?:\/\//i.test(src) || src.startsWith("//")) {
    return src;
  }
  const base = origin.replace(/\/+$/, "");
  return src.startsWith("/") ? `${base}${src}` : `${base}/${src}`;
}

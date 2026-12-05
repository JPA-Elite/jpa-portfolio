import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { read_media_token } from "@/lib/media-token";
import {
  absolute_media_src,
  cloudinary_media_path,
  is_proxyable_cloudinary_url,
  media_src,
  media_src_or_null,
} from "@/utils/media-url";

const ENV_KEYS = [
  "MEDIA_TOKEN_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "MEDIA_PROXY_ENABLED",
  "MEDIA_URL_TTL_SECONDS",
] as const;
const ORIGINAL: Record<string, string | undefined> = {};
const CLOUDINARY_URL =
  "https://res.cloudinary.com/test-cloud/image/upload/v1744089628/gallery/photo.jpg";

beforeEach(() => {
  for (const key of ENV_KEYS) {
    ORIGINAL[key] = process.env[key];
  }
  process.env.MEDIA_TOKEN_SECRET = "test-media-secret";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.MEDIA_PROXY_ENABLED = "true";
  process.env.MEDIA_URL_TTL_SECONDS = "604800";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = ORIGINAL[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("cloudinary_media_path", () => {
  it("extracts the path for the configured cloud", () => {
    expect(cloudinary_media_path(CLOUDINARY_URL)).toBe(
      "image/upload/v1744089628/gallery/photo.jpg",
    );
  });

  it("keeps transformation query strings", () => {
    expect(cloudinary_media_path(`${CLOUDINARY_URL}?f_auto,q_auto`)).toBe(
      "image/upload/v1744089628/gallery/photo.jpg?f_auto,q_auto",
    );
  });

  it("ignores other hosts and clouds", () => {
    expect(cloudinary_media_path("https://example.com/image/upload/a.jpg")).toBeNull();
    expect(
      cloudinary_media_path(
        "https://res.cloudinary.com/other-cloud/image/upload/a.jpg",
      ),
    ).toBeNull();
  });

  it("ignores non-string values", () => {
    expect(cloudinary_media_path(null)).toBeNull();
    expect(cloudinary_media_path(undefined)).toBeNull();
    expect(cloudinary_media_path(42)).toBeNull();
  });
});

describe("media_src", () => {
  it("maps a Cloudinary URL to a signed proxy URL", () => {
    const src = media_src(CLOUDINARY_URL);
    expect(src.startsWith("/api/media/")).toBe(true);
    const token = src.slice("/api/media/".length);
    expect(read_media_token(token)?.path).toBe("image/upload/v1744089628/gallery/photo.jpg");
  });

  it("appends the extension for video paths", () => {
    const src = media_src(
      "https://res.cloudinary.com/test-cloud/video/upload/v1/vlog/clip.mp4",
    );
    expect(src).toMatch(/^\/api\/media\/[^?]+\?ext=mp4$/);
    const token = src.slice("/api/media/".length).split("?")[0];
    expect(read_media_token(token)?.path).toBe("video/upload/v1/vlog/clip.mp4");
  });

  it("passes through static and external URLs", () => {
    expect(media_src("/static/images/a.webp")).toBe("/static/images/a.webp");
    expect(media_src("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
  });

  it("passes through when proxying is disabled", () => {
    process.env.MEDIA_PROXY_ENABLED = "false";
    expect(media_src(CLOUDINARY_URL)).toBe(CLOUDINARY_URL);
  });

  it("passes through when the secret is missing", () => {
    delete process.env.MEDIA_TOKEN_SECRET;
    expect(media_src(CLOUDINARY_URL)).toBe(CLOUDINARY_URL);
  });

  it("returns an empty string for empty values", () => {
    expect(media_src("")).toBe("");
    expect(media_src(null)).toBe("");
    expect(media_src(undefined)).toBe("");
  });
});

describe("is_proxyable_cloudinary_url", () => {
  it("accepts upload urls for the configured cloud", () => {
    expect(is_proxyable_cloudinary_url(CLOUDINARY_URL)).toBe(true);
    expect(
      is_proxyable_cloudinary_url(
        "https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3",
      ),
    ).toBe(true);
  });

  it("rejects foreign hosts, other clouds and non-upload paths", () => {
    expect(is_proxyable_cloudinary_url("https://cdn.example.com/a.png")).toBe(false);
    expect(
      is_proxyable_cloudinary_url("https://res.cloudinary.com/other-cloud/image/upload/a.jpg"),
    ).toBe(false);
    expect(
      is_proxyable_cloudinary_url("https://res.cloudinary.com/test-cloud/image/authenticated/a.jpg"),
    ).toBe(false);
    expect(is_proxyable_cloudinary_url(null)).toBe(false);
  });
});

describe("media_src_or_null", () => {
  it("maps Cloudinary URLs and keeps static URLs", () => {
    expect(media_src_or_null(CLOUDINARY_URL)?.startsWith("/api/media/")).toBe(true);
    expect(media_src_or_null("/static/images/a.webp")).toBe("/static/images/a.webp");
  });

  it("returns null for empty values", () => {
    expect(media_src_or_null(null)).toBeNull();
    expect(media_src_or_null(undefined)).toBeNull();
    expect(media_src_or_null("")).toBeNull();
    expect(media_src_or_null(42)).toBeNull();
  });
});

describe("absolute_media_src", () => {
  it("prefixes the origin for proxy and static paths", () => {
    const src = absolute_media_src(CLOUDINARY_URL, "https://portfolio.example.com");
    expect(src.startsWith("https://portfolio.example.com/api/media/")).toBe(true);
    expect(absolute_media_src("/static/images/a.webp", "https://portfolio.example.com")).toBe(
      "https://portfolio.example.com/static/images/a.webp",
    );
  });

  it("leaves absolute URLs untouched", () => {
    const external = "https://cdn.example.com/a.png";
    expect(absolute_media_src(external, "https://portfolio.example.com")).toBe(external);
  });

  it("returns an empty string for empty values", () => {
    expect(absolute_media_src("", "https://portfolio.example.com")).toBe("");
  });
});

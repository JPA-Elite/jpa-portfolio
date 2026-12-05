import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  create_media_token,
  is_allowed_media_path,
  read_media_token,
} from "@/lib/media-token";

const ENV_KEYS = ["MEDIA_TOKEN_SECRET", "MEDIA_URL_TTL_SECONDS", "MEDIA_PROXY_ENABLED"] as const;
const ORIGINAL: Record<string, string | undefined> = {};
const IMAGE_PATH = "image/upload/v1744089628/gallery/photo.jpg";

beforeEach(() => {
  for (const key of ENV_KEYS) {
    ORIGINAL[key] = process.env[key];
  }
  process.env.MEDIA_TOKEN_SECRET = "test-media-secret";
  process.env.MEDIA_URL_TTL_SECONDS = "604800";
  process.env.MEDIA_PROXY_ENABLED = "true";
});

afterEach(() => {
  vi.useRealTimers();
  for (const key of ENV_KEYS) {
    const value = ORIGINAL[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("is_allowed_media_path", () => {
  it("accepts image, video and raw upload paths", () => {
    expect(is_allowed_media_path(IMAGE_PATH)).toBe(true);
    expect(is_allowed_media_path("video/upload/v1/vlog/clip.mp4")).toBe(true);
    expect(is_allowed_media_path("raw/upload/v1/file.pdf")).toBe(true);
  });

  it("rejects absolute, traversal and non-upload paths", () => {
    expect(is_allowed_media_path("/image/upload/photo.jpg")).toBe(false);
    expect(is_allowed_media_path("image/upload/../../secret")).toBe(false);
    expect(is_allowed_media_path("https://res.cloudinary.com/cloud/image/upload/a.jpg")).toBe(false);
    expect(is_allowed_media_path("image/authenticated/a.jpg")).toBe(false);
    expect(is_allowed_media_path("")).toBe(false);
  });

  it("rejects control characters", () => {
    expect(is_allowed_media_path("image/upload/a\u0000b.jpg")).toBe(false);
  });
});

describe("create_media_token", () => {
  it("creates a token that round trips", () => {
    const token = create_media_token(IMAGE_PATH);
    expect(token).toBeTruthy();
    const payload = read_media_token(token as string);
    expect(payload?.path).toBe(IMAGE_PATH);
    expect(payload?.expires).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("keeps the token stable inside the same hour bucket", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T10:00:00Z"));
    const first = create_media_token(IMAGE_PATH);
    vi.setSystemTime(new Date("2026-05-01T10:30:00Z"));
    const second = create_media_token(IMAGE_PATH);
    expect(first).toBe(second);
  });

  it("returns null without a secret", () => {
    delete process.env.MEDIA_TOKEN_SECRET;
    expect(create_media_token(IMAGE_PATH)).toBeNull();
  });

  it("returns null for a disallowed path", () => {
    expect(create_media_token("https://example.com/a.jpg")).toBeNull();
  });

  it("round trips a download name", () => {
    const token = create_media_token(IMAGE_PATH, { download_name: "Music A" });
    expect(read_media_token(token as string)?.name).toBe("Music A");
  });

  it("drops an empty download name", () => {
    const token = create_media_token(IMAGE_PATH, { download_name: "   " });
    expect(read_media_token(token as string)?.name).toBeUndefined();
  });
});

describe("read_media_token", () => {
  it("rejects a modified payload", () => {
    const token = create_media_token(IMAGE_PATH) as string;
    const [encoded, signature] = token.split(".");
    const tampered = `${encoded[0] === "A" ? "B" : "A"}${encoded.slice(1)}.${signature}`;
    expect(read_media_token(tampered)).toBeNull();
  });

  it("rejects a modified signature", () => {
    const token = create_media_token(IMAGE_PATH) as string;
    const [encoded, signature] = token.split(".");
    const tampered = `${encoded}.${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
    expect(read_media_token(tampered)).toBeNull();
  });

  it("rejects expired tokens", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T00:00:00Z"));
    const token = create_media_token(IMAGE_PATH, { ttl_seconds: 60 }) as string;
    vi.setSystemTime(new Date("2026-05-02T00:00:00Z"));
    expect(read_media_token(token)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    expect(read_media_token("")).toBeNull();
    expect(read_media_token("only-one-part")).toBeNull();
    expect(read_media_token("a.b.c")).toBeNull();
    expect(read_media_token("a".repeat(4096))).toBeNull();
  });
});

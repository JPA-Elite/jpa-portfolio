import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { media_route } from "@/Controllers/api/MediaController";
import { SITE_DOMAINS } from "@/constants/site";
import { create_media_token } from "@/lib/media-token";

const ENV_KEYS = [
  "MEDIA_TOKEN_SECRET",
  "MEDIA_URL_TTL_SECONDS",
  "MEDIA_PROXY_ENABLED",
  "CLOUDINARY_CLOUD_NAME",
  "LANDING_DOMAIN",
  "PROFESSIONAL_DOMAIN",
  "SOCIAL_DOMAIN",
  "ADMIN_DOMAIN",
] as const;
const ORIGINAL: Record<string, string | undefined> = {};
const MEDIA_PATH = "image/upload/v1744089628/gallery/photo.jpg";
const UPSTREAM_URL = `https://res.cloudinary.com/test-cloud/${MEDIA_PATH}`;
const fetch_mock = vi.fn();
let token = "";

function media_request(token_value: string, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost/api/media/${token_value}`, { headers });
}

function upstream_ok(): Response {
  return new Response("bytes", {
    status: 200,
    headers: {
      "content-type": "image/jpeg",
      "content-length": "5",
      etag: '"media-1"',
      "last-modified": "Wed, 01 Jan 2026 00:00:00 GMT",
      "accept-ranges": "bytes",
    },
  });
}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    ORIGINAL[key] = process.env[key];
  }
  process.env.MEDIA_TOKEN_SECRET = "test-media-secret";
  process.env.MEDIA_URL_TTL_SECONDS = "604800";
  process.env.MEDIA_PROXY_ENABLED = "true";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.LANDING_DOMAIN = SITE_DOMAINS.landing.production;
  process.env.PROFESSIONAL_DOMAIN = SITE_DOMAINS.professional.production;
  process.env.SOCIAL_DOMAIN = SITE_DOMAINS.social.production;
  process.env.ADMIN_DOMAIN = SITE_DOMAINS.admin.production;
  token = create_media_token(MEDIA_PATH) as string;
  fetch_mock.mockReset();
  vi.stubGlobal("fetch", fetch_mock);
});

afterEach(() => {
  vi.unstubAllGlobals();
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

describe("media_route", () => {
  it("streams the upstream asset with cache and safety headers", async () => {
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("content-length")).toBe("5");
    expect(response.headers.get("etag")).toBe('"media-1"');
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toMatch(
      /public, max-age=\d+, s-maxage=\d+/,
    );
    expect(fetch_mock).toHaveBeenCalledWith(
      UPSTREAM_URL,
      expect.objectContaining({ redirect: "manual" }),
    );
    const init = fetch_mock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(init.headers["Accept-Encoding"]).toBe("identity");
  });

  it("rejects an invalid token before calling upstream", async () => {
    const response = await media_route(media_request("bad.token"), "bad.token");

    expect(response.status).toBe(403);
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("rejects a missing token", async () => {
    const response = await media_route(media_request(""), "");

    expect(response.status).toBe(403);
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("rejects an expired token", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T00:00:00Z"));
    token = create_media_token(MEDIA_PATH, { ttl_seconds: 60 }) as string;
    vi.setSystemTime(new Date("2026-05-02T00:00:00Z"));

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(403);
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("allows requests without a referer", async () => {
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(200);
  });

  it("allows a configured site referer", async () => {
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(
      media_request(token, { referer: `https://${SITE_DOMAINS.professional.production}/portfolio` }),
      token,
    );

    expect(response.status).toBe(200);
  });

  it("blocks a foreign referer", async () => {
    const response = await media_route(
      media_request(token, { referer: "https://evil.com/hotlink" }),
      token,
    );

    expect(response.status).toBe(403);
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("forwards range requests", async () => {
    fetch_mock.mockResolvedValue(
      new Response("x", {
        status: 206,
        headers: {
          "content-type": "video/mp4",
          "content-range": "bytes 0-0/10",
          "accept-ranges": "bytes",
        },
      }),
    );

    const response = await media_route(media_request(token, { range: "bytes=0-0" }), token);

    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 0-0/10");
    const init = fetch_mock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(init.headers.Range).toBe("bytes=0-0");
  });

  it("forwards conditional headers and returns 304", async () => {
    fetch_mock.mockResolvedValue(
      new Response(null, { status: 304, headers: { etag: '"media-1"' } }),
    );

    const response = await media_route(
      new Request(`http://localhost/api/media/${token}`, {
        headers: { "if-none-match": '"media-1"' },
      }),
      token,
    );

    expect(response.status).toBe(304);
    expect(response.headers.get("etag")).toBe('"media-1"');
    const init = fetch_mock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(init.headers["If-None-Match"]).toBe('"media-1"');
  });

  it("skips the body for head requests", async () => {
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(
      new Request(`http://localhost/api/media/${token}`, { method: "HEAD" }),
      token,
    );

    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
    expect(response.headers.get("content-type")).toBe("image/jpeg");
  });

  it("sets an attachment header for downloads", async () => {
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(
      new Request(`http://localhost/api/media/${token}?download=1`),
      token,
    );

    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="photo.jpg"',
    );
  });

  it("names downloads after the token title with underscores", async () => {
    const audio_path = "video/upload/v1744089628/music/a09aumv54pxocezezawf.mp3";
    const named = create_media_token(audio_path, { download_name: "Music A" }) as string;
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(
      new Request(`http://localhost/api/media/${named}?download=1`),
      named,
    );

    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="Music_A.mp3"; filename*=UTF-8''Music_A.mp3`,
    );
  });

  it("keeps unicode titles readable in the utf8 filename", async () => {
    const audio_path = "video/upload/v1744089628/music/a09aumv54pxocezezawf.mp3";
    const named = create_media_token(audio_path, { download_name: "Café Song" }) as string;
    fetch_mock.mockResolvedValue(upstream_ok());

    const response = await media_route(
      new Request(`http://localhost/api/media/${named}?download=1`),
      named,
    );

    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="Caf_Song.mp3"; filename*=UTF-8''Caf%C3%A9_Song.mp3`,
    );
  });

  it("returns 404 when the upstream asset is missing", async () => {
    fetch_mock.mockResolvedValue(new Response(null, { status: 404 }));

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(404);
  });

  it("returns 502 when the upstream fails", async () => {
    fetch_mock.mockResolvedValue(new Response(null, { status: 500 }));

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(502);
  });

  it("rejects redirects outside Cloudinary", async () => {
    fetch_mock.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://evil.com/photo.jpg" },
      }),
    );

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(502);
    expect(fetch_mock).toHaveBeenCalledTimes(1);
  });

  it("follows redirects inside the configured cloud", async () => {
    fetch_mock
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: {
            location:
              "https://res.cloudinary.com/test-cloud/image/upload/v2/gallery/photo.jpg",
          },
        }),
      )
      .mockResolvedValueOnce(upstream_ok());

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(200);
    expect(fetch_mock).toHaveBeenCalledTimes(2);
  });

  it("returns 404 when the cloud name is not configured", async () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;

    const response = await media_route(media_request(token), token);

    expect(response.status).toBe(404);
    expect(fetch_mock).not.toHaveBeenCalled();
  });
});

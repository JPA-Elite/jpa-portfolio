import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  chat_service: {
    get_qa_data: vi.fn(),
    resolve: vi.fn(),
    resolve_stream: vi.fn(),
  },
  music_service: {
    get_music_by_url: vi.fn(),
  },
  visit_service: {
    delete_page_system_info: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  chat_service: () => state.chat_service,
  music_service: () => state.music_service,
  visit_service: () => state.visit_service,
}));

import {
  change_language_route,
  chat_route,
  chat_stream_route,
  delete_page_system_info_route,
  download_song_route,
  get_client_ip_route,
  profile_config_route,
  proxy_audio_route,
} from "@/Controllers/api/BaseController";

function json_request(path: string, body: Record<string, unknown> = {}): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "11.1.1.1" },
    body: JSON.stringify(body),
  });
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

function reset(): void {
  Object.values(state.chat_service).forEach((mock) => mock.mockReset());
  Object.values(state.music_service).forEach((mock) => mock.mockReset());
  Object.values(state.visit_service).forEach((mock) => mock.mockReset());
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("change_language_route", () => {
  it("redirects back to the referer and sets the language cookie", async () => {
    const response = await change_language_route(
      new Request("http://localhost/change_language/fr", {
        headers: { referer: "http://localhost/portfolio?search=abc&page=2" },
      }),
      "fr",
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/portfolio?page=2");
    expect(response.headers.get("set-cookie") ?? "").toContain("lang=fr");
  });

  it("falls back to the site root for a bad referer", async () => {
    const response = await change_language_route(
      new Request("http://localhost/change_language/ceb", { headers: { referer: "not a url" } }),
      "ceb",
    );

    expect(response.headers.get("location")).toBe("http://localhost/");
  });
});

describe("delete_page_system_info_route", () => {
  beforeEach(reset);

  it("deletes the selected records", async () => {
    state.visit_service.delete_page_system_info.mockResolvedValue({ status: "success" });

    const response = await delete_page_system_info_route(
      json_request("/admin/api/delete-page-system-info", { records: [{ _id: "v1" }] }),
    );

    expect(state.visit_service.delete_page_system_info).toHaveBeenCalledWith([{ _id: "v1" }]);
    expect(await payload(response)).toEqual({ status: "success" });
  });

  it("defaults to an empty selection", async () => {
    state.visit_service.delete_page_system_info.mockResolvedValue({ status: "success" });

    await delete_page_system_info_route(json_request("/admin/api/delete-page-system-info"));

    expect(state.visit_service.delete_page_system_info).toHaveBeenCalledWith([]);
  });
});

describe("profile_config_route", () => {
  beforeEach(reset);

  it("returns the QA data with a short private cache", async () => {
    state.chat_service.get_qa_data.mockResolvedValue([{ question: "Hi", answer: "Hello" }]);

    const response = await profile_config_route();

    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=300, stale-while-revalidate=60",
    );
    expect(await payload(response)).toEqual({
      qaData: [{ question: "Hi", answer: "Hello" }],
    });
  });
});

describe("chat_route", () => {
  beforeEach(reset);

  it("rejects an empty message", async () => {
    const response = await chat_route(json_request("/api/chat", { message: "   " }));

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ errors: {} });
    expect(state.chat_service.resolve).not.toHaveBeenCalled();
  });

  it("resolves the reply with the session id", async () => {
    state.chat_service.resolve.mockResolvedValue({ reply: "Hello", session_id: "s1" });

    const response = await chat_route(
      json_request("/api/chat", { message: "Hi", session_id: "s1" }),
      "professional",
      "http://localhost",
    );

    expect(state.chat_service.resolve).toHaveBeenCalledWith("Hi", null, "s1");
    expect(await payload(response)).toEqual({ reply: "Hello", session_id: "s1" });
  });
});

describe("chat_stream_route", () => {
  beforeEach(reset);

  it("streams start, events and the done marker", async () => {
    state.chat_service.resolve_stream.mockImplementation(async function* () {
      yield { type: "chunk", text: "Hel" };
      yield { type: "chunk", text: "lo" };
    });

    const response = await chat_stream_route(json_request("/api/chat-stream", { message: "Hi" }));
    const body = await response.text();

    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(body).toContain('data: {"type":"start"}');
    expect(body).toContain('data: {"type":"chunk","text":"Hel"}');
    expect(body.trim().endsWith("data: [DONE]")).toBe(true);
  });

  it("emits an error event when the stream throws", async () => {
    state.chat_service.resolve_stream.mockImplementation(async function* () {
      throw new Error("model down");
    });

    const response = await chat_stream_route(json_request("/api/chat-stream", { message: "Hi" }));
    const body = await response.text();

    expect(body).toContain('data: {"type":"error"}');
    expect(body.trim().endsWith("data: [DONE]")).toBe(true);
  });
});

describe("download_song_route", () => {
  beforeEach(() => {
    reset();
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
  });

  it("requires a url", async () => {
    const response = await download_song_route(
      new Request("http://localhost/api/download-song"),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.url).toBe("The url field is required.");
  });

  it("rejects urls outside the configured cloud", async () => {
    const fetch_mock = vi.fn();
    vi.stubGlobal("fetch", fetch_mock);

    const response = await download_song_route(
      new Request("http://localhost/api/download-song?url=https://cdn.example.com/song.mp3"),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.url).toBe("Invalid media URL.");
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("names the download after the track", async () => {
    state.music_service.get_music_by_url.mockResolvedValue({ title: "Song One", artist: "Jane" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("audio-bytes", { headers: { "content-type": "audio/mpeg" } })),
    );

    const response = await download_song_route(
      new Request(
        "http://localhost/api/download-song?url=https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3",
      ),
    );

    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(response.headers.get("content-disposition")).toContain('filename="Song One - Jane.mp3"');
    expect(await response.text()).toBe("audio-bytes");
  });

  it("falls back to a generic filename and reports upstream failures", async () => {
    state.music_service.get_music_by_url.mockResolvedValue(null);
    const fetch_mock = vi
      .fn()
      .mockResolvedValueOnce(new Response("bytes", { headers: { "content-type": "audio/mpeg" } }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetch_mock);

    const ok = await download_song_route(
      new Request(
        "http://localhost/api/download-song?url=https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3",
      ),
    );
    const failed = await download_song_route(
      new Request(
        "http://localhost/api/download-song?url=https://res.cloudinary.com/test-cloud/video/upload/v1/music/missing.mp3",
      ),
    );

    expect(ok.headers.get("content-disposition")).toContain('filename="download -.mp3"');
    expect(failed.status).toBe(500);
    expect(await payload(failed)).toEqual({ error: "Failed to download file" });
  });
});

describe("get_client_ip_route", () => {
  it("returns the forwarded address", async () => {
    const response = await get_client_ip_route(
      new Request("http://localhost/api/client-ip", { headers: { "x-forwarded-for": "12.2.2.2" } }),
    );

    expect(await payload(response)).toEqual({ ip: "12.2.2.2" });
  });
});

describe("proxy_audio_route", () => {
  beforeEach(() => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
  });

  it("forwards the range header and strips hop-by-hop headers", async () => {
    const fetch_mock = vi.fn(async () =>
      new Response("audio", {
        status: 206,
        headers: {
          "content-type": "audio/mpeg",
          "content-length": "5",
          "content-encoding": "gzip",
          "accept-ranges": "bytes",
        },
      }),
    );
    vi.stubGlobal("fetch", fetch_mock);

    const response = await proxy_audio_route(
      new Request(
        "http://localhost/api/proxy-audio?url=https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3",
        {
          headers: { range: "bytes=0-4" },
        },
      ),
    );

    expect(fetch_mock).toHaveBeenCalledWith(
      "https://res.cloudinary.com/test-cloud/video/upload/v1/music/song.mp3",
      {
        headers: { Range: "bytes=0-4" },
        redirect: "follow",
      },
    );
    expect(response.status).toBe(206);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(response.headers.get("content-length")).toBeNull();
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("accept-ranges")).toBe("bytes");
  });

  it("rejects urls outside the configured cloud", async () => {
    const fetch_mock = vi.fn();
    vi.stubGlobal("fetch", fetch_mock);

    const response = await proxy_audio_route(
      new Request("http://localhost/api/proxy-audio?url=https://cdn.example.com/song.mp3"),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.url).toBe("Invalid media URL.");
    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("requires a url", async () => {
    const response = await proxy_audio_route(new Request("http://localhost/api/proxy-audio"));

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.url).toBe("The url field is required.");
  });
});

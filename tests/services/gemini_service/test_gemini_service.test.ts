import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GEMINI_API_BASE,
  GEMINI_DEFAULT_MODEL,
  GeminiService,
} from "@/Services/GeminiService";

const ENV_KEYS = ["GEMINI_API_KEY", "GEMINI_API_KEY_1", "GEMINI_API_KEY_2", "GEMINI_MODEL"];

function sse_body(lines: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(`${line}\n`));
      }
      controller.close();
    },
  });
}

function completion(text: string): Response {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status: 200 },
  );
}

async function drain(stream: AsyncGenerator<string>): Promise<string[]> {
  const chunks: string[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return chunks;
}

describe("GeminiService", () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) {
      delete process.env[key];
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of ENV_KEYS) {
      delete process.env[key];
    }
  });

  it("reports availability from an explicit key", () => {
    expect(new GeminiService({ api_key: "key-1" }).is_available()).toBe(true);
    expect(new GeminiService({ api_key: "" }).is_available()).toBe(false);
    expect(new GeminiService({ api_key: "key-1" }).api_key).toBe("key-1");
  });

  it("collects numbered and primary env keys in order", () => {
    process.env.GEMINI_API_KEY = "primary";
    process.env.GEMINI_API_KEY_2 = "second";
    process.env.GEMINI_API_KEY_1 = "first";
    const service = new GeminiService();

    expect(service.api_keys).toEqual(["primary", "first", "second"]);
    expect(service.api_key).toBe("primary");
  });

  it("uses the configured or default model", () => {
    expect(new GeminiService().model).toBe(GEMINI_DEFAULT_MODEL);

    process.env.GEMINI_MODEL = "gemini-custom";
    expect(new GeminiService().model).toBe("gemini-custom");
    expect(new GeminiService({ model: "explicit" }).model).toBe("explicit");
  });

  it("returns null without keys or a question", async () => {
    expect(await new GeminiService().answer("Hi", "context")).toBeNull();
    expect(await new GeminiService({ api_key: "k" }).answer("  ", "context")).toBeNull();
  });

  it("extracts text and drops thought parts", () => {
    const service = new GeminiService({ api_key: "k" });

    expect(
      service._extract_text({
        candidates: [{ content: { parts: [{ text: " Hi " }, { thought: true, text: "x" }] } }],
      }),
    ).toBe("Hi");
    expect(service._extract_text({ candidates: [] })).toBeNull();
    expect(service._extract_text({})).toBeNull();
  });

  it("posts to the generateContent endpoint and returns the answer", async () => {
    const fetch_mock = vi.fn(async (_url: string, _init?: RequestInit) => completion("  Answer  "));
    vi.stubGlobal("fetch", fetch_mock);
    const service = new GeminiService({ api_key: "k", model: "m1" });

    expect(await service.answer("Question", "Context")).toBe("Answer");
    expect(fetch_mock).toHaveBeenCalledWith(
      `${GEMINI_API_BASE}/m1:generateContent?key=k`,
      expect.objectContaining({ method: "POST" }),
    );
    const body = JSON.parse((fetch_mock.mock.calls[0][1] as RequestInit).body as string);
    expect(body.contents[0].parts[0].text).toContain("Question");
    expect(body.contents[0].parts[0].text).toContain("Context");
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(body.generationConfig.maxOutputTokens).toBe(220);
  });

  it("rejects unrelated answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("UNRELATED")));
    const service = new GeminiService({ api_key: "k" });

    expect(await service.answer("Question", "Context")).toBeNull();
  });

  it("rejects related markers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("not related")));
    const service = new GeminiService({ api_key: "k" });

    expect(await service.answer("Question", "Context")).toBeNull();
  });

  it("falls back to the next model on rate limits", async () => {
    const fetch_mock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(completion("From fallback"));
    vi.stubGlobal("fetch", fetch_mock);
    const service = new GeminiService({ api_key: "k", model: "m1", fallback_models: ["m2"] });

    expect(await service.answer("Question", "Context")).toBe("From fallback");
    expect(fetch_mock.mock.calls[0][0]).toContain("/m1:");
    expect(fetch_mock.mock.calls[1][0]).toContain("/m2:");
  });

  it("returns null when every attempt fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    const service = new GeminiService({ api_key: "k", fallback_models: ["m2"] });

    expect(await service.answer("Question", "Context")).toBeNull();
  });

  it("streams text chunks from the SSE response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          sse_body([
            'data: {"candidates":[{"content":{"parts":[{"text":"Hel"}]}}]}',
            'data: {"candidates":[{"content":{"parts":[{"text":"lo","thought":true}]}}]}',
            'data: {"candidates":[{"content":{"parts":[{"text":" there"}]}}]}',
            "data: [DONE]",
          ]),
          { status: 200 },
        ),
      ),
    );
    const service = new GeminiService({ api_key: "k", model: "m1" });

    expect(await drain(service.stream_answer("Question", "Context"))).toEqual([
      "Hel there",
    ]);
  });

  it("stops streaming when the model marks the question as unrelated", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          sse_body(['data: {"candidates":[{"content":{"parts":[{"text":"UNRELATED"}]}}]}']),
          { status: 200 },
        ),
      ),
    );
    const service = new GeminiService({ api_key: "k" });

    expect(await drain(service.stream_answer("Question", "Context"))).toEqual([]);
  });

  it("streams nothing without keys", async () => {
    expect(await drain(new GeminiService().stream_answer("Question", "Context"))).toEqual([]);
  });
});

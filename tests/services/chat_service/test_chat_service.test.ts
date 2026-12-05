import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChatService } from "@/Services/ChatService";
import { KnowledgeBaseService } from "@/Services/KnowledgeBaseService";
import { cache } from "@/lib/cache";

const MARKDOWN = [
  "## What is your name?",
  "Key: name",
  "Aliases: who are you, your name",
  "My name is Joshua.",
  "",
  "## What are your skills?",
  "Key: skills",
  "Aliases: tech stack",
  "I build web apps with TypeScript.",
  "",
].join("\n");

function build(overrides: Record<string, any> = {}): ChatService {
  return new ChatService({
    knowledge_base_service: new KnowledgeBaseService({ text: MARKDOWN }),
    ...overrides,
  });
}

async function drain<T>(stream: AsyncGenerator<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of stream) {
    items.push(item);
  }
  return items;
}

describe("ChatService", () => {
  beforeEach(() => {
    cache.clear_prefix("chat_");
  });

  it("builds QA items from the knowledge base", async () => {
    const items = await build().get_qa_data();

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      question: "What is your name?",
      answer: "My name is Joshua.",
      aliases: ["who are you", "your name"],
      source_heading: "What is your name?",
    });
  });

  it("answers directly from a matching QA item", async () => {
    const service = build();
    const qa = await service.get_qa_data();

    const reply = await service.resolve("What is your name?", qa);

    expect(reply).toEqual({
      answer: "My name is Joshua.",
      action: null,
      matched_question: "What is your name?",
    });
  });

  it("answers a matching QA item without calling the AI", async () => {
    const answer = vi.fn(async () => "AI answer");
    const stream_answer = vi.fn(async function* () {
      yield "AI";
    });
    const service = build({ gemini_service: { answer, stream_answer } });

    const reply = await service.resolve("What is your name?");

    expect(reply).toEqual({
      answer: "My name is Joshua.",
      action: null,
      matched_question: "What is your name?",
    });
    expect(answer).not.toHaveBeenCalled();
    expect(stream_answer).not.toHaveBeenCalled();
  });

  it("returns the fallback for an empty message", async () => {
    const reply = await build().resolve("   ");

    expect(reply.answer.trim().length).toBeGreaterThan(0);
    expect(reply.action).toBeNull();
    expect(reply.matched_question).toBeNull();
  });

  it("answers greetings and farewells", async () => {
    const service = build();

    const greeting = await service.resolve("hi");
    const farewell = await service.resolve("goodbye");

    expect(greeting.answer).not.toBe(farewell.answer);
    expect(greeting.action).toBeNull();
  });

  it("detects message families", () => {
    const service = build();

    expect(service._is_greeting("hello")).toBe(true);
    expect(service._is_farewell("bye")).toBe(true);
    expect(service._is_appreciation("thank you")).toBe(true);
    expect(service._is_emoji_only("🚀🚀")).toBe(true);
    expect(service._is_greeting("what are your skills")).toBe(false);
  });

  it("matches whole words only", () => {
    const service = build();

    expect(service._contains_word("i build web apps", "build")).toBe(true);
    expect(service._contains_word("building apps", "build")).toBe(false);
  });

  it("uses the AI answer when the gemini service responds", async () => {
    const answer = vi.fn(async () => "AI answer");
    const service = build({ gemini_service: { answer } });

    expect(await service._ai_chat_answer("What is your name?")).toBe("AI answer");
    expect(answer).toHaveBeenCalledWith("What is your name?", expect.any(String), expect.any(Array));
  });

  it("skips the AI when no gemini service is available", async () => {
    const service = build({ gemini_service: null });

    expect(await service._ai_chat_answer("What is your name?")).toBeNull();
  });

  it("streams AI tokens", async () => {
    const service = build({
      gemini_service: {
        answer: vi.fn(async () => null),
        stream_answer: async function* () {
          yield "Hello";
          yield "";
          yield " there";
        },
      },
    });

    expect(await drain(service._ai_chat_answer_stream("What is your name?"))).toEqual([
      "Hello",
      " there",
    ]);
  });

  it("streams a final event for an empty message", async () => {
    const events = await drain(build().resolve_stream("   "));

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("final");
    expect(events[0].result.answer.trim().length).toBeGreaterThan(0);
  });

  it("streams tokens and a final answer from the AI", async () => {
    const service = build({
      gemini_service: {
        answer: vi.fn(async () => null),
        stream_answer: async function* () {
          yield "Joshua";
          yield " here.";
        },
      },
    });

    const events = await drain(service.resolve_stream("Explain kubernetes autoscaling policies"));

    expect(events.filter((event) => event.type === "token")).toEqual([
      { type: "token", text: "Joshua" },
      { type: "token", text: " here." },
    ]);
    expect(events[events.length - 1]).toEqual({
      type: "final",
      result: { answer: "Joshua here.", action: null, matched_question: null },
    });
  });

  it("builds the live context once and caches it", async () => {
    const get_active_key_projects = vi.fn(async () => [{ title: "Portfolio" }]);
    const service = new ChatService({
      knowledge_base_service: new KnowledgeBaseService({ text: MARKDOWN }),
      key_project_service: { get_active_key_projects },
      company_roadmap_service: { get_active_company_roadmaps: vi.fn(async () => []) },
      gallery_service: { search_gallery_paginated: vi.fn(async () => [[], 0]) },
      video_service: { search_video_paginated: vi.fn(async () => [[], 0]) },
      music_service: { get_paginated_music_list: vi.fn(async () => [[], 0]) },
    });

    const first = await service._live_context("en");
    const second = await service._live_context("en");

    expect(first.lines).toContain("PROJECTS: Portfolio");
    expect(second).toBe(first);
    expect(get_active_key_projects).toHaveBeenCalledTimes(1);
  });

  it("queries every content source only once when searching topics", async () => {
    const calls: string[] = [];
    const record = (name: string) => {
      calls.push(name);
    };
    const service = new ChatService({
      knowledge_base_service: new KnowledgeBaseService({ text: MARKDOWN }),
      key_project_service: {
        get_active_key_projects: vi.fn(async () => {
          record("projects");
          return [];
        }),
      },
      company_roadmap_service: {
        get_active_company_roadmaps: vi.fn(async () => {
          record("experience");
          return [];
        }),
      },
      gallery_service: {
        search_gallery_paginated: vi.fn(async () => {
          record("gallery");
          return [[], 0];
        }),
      },
      video_service: {
        search_video_paginated: vi.fn(async () => {
          record("vlog");
          return [[], 0];
        }),
      },
      music_service: {
        get_paginated_music_list: vi.fn(async () => {
          record("music");
          return [[], 0];
        }),
      },
    });

    expect(await service._search_topics_content("unknown phrase")).toBeNull();
    expect(calls.sort()).toEqual(["experience", "gallery", "music", "projects", "vlog"]);
  });
});

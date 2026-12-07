import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_MAXIMIZED_KEY,
  CHAT_MESSAGES_KEY,
  CHAT_MUTED_KEY,
  CHAT_OPTIONS_KEY,
  CHAT_SESSION_KEY,
  CHAT_VISIBLE_KEY,
  use_chat,
} from "@/stores/chat";

const INITIAL = {
  messages: [],
  qa: [],
  session_id: "",
  ready: false,
  visible: false,
  maximized: false,
  muted: false,
  options_collapsed: false,
};

function create_local_storage(seed: Record<string, string> = {}) {
  const entries = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
    clear: () => entries.clear(),
  };
}

function stub_window(seed: Record<string, string> = {}) {
  const localStorage = create_local_storage(seed);
  vi.stubGlobal("window", { localStorage });
  return localStorage;
}

function json_response(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

describe("use_chat", () => {
  const fetch_mock = vi.fn();

  beforeEach(() => {
    use_chat.setState({ ...INITIAL });
    fetch_mock.mockReset();
    vi.stubGlobal("fetch", fetch_mock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hydrates cached messages and the persisted panel settings", async () => {
    stub_window({
      [CHAT_MESSAGES_KEY]: JSON.stringify([
        { text: "hello", role: "user", timestamp: 10 },
        { text: "hi there", role: "bot", timestamp: 20 },
      ]),
      [CHAT_VISIBLE_KEY]: "true",
      [CHAT_MAXIMIZED_KEY]: "true",
      [CHAT_MUTED_KEY]: "true",
      [CHAT_OPTIONS_KEY]: "true",
    });
    fetch_mock.mockResolvedValue(json_response({ qaData: [{ question: "hello" }] }));

    await use_chat.getState().load();

    const state = use_chat.getState();
    expect(state.ready).toBe(true);
    expect(state.qa).toEqual([{ question: "hello" }]);
    expect(state.messages.map((message) => message.text)).toEqual(["hello", "hi there"]);
    expect(state.messages[0].role).toBe("user");
    expect(state.messages[1].linkify).toBe(true);
    expect(state.visible).toBe(true);
    expect(state.maximized).toBe(true);
    expect(state.muted).toBe(true);
    expect(state.options_collapsed).toBe(true);
    expect(state.session_id).toBeTruthy();
  });

  it("maps legacy string cache entries using the known questions", async () => {
    stub_window({ [CHAT_MESSAGES_KEY]: JSON.stringify(["hello", "unmatched"]) });
    fetch_mock.mockResolvedValue(json_response({ qaData: [{ question: "hello" }] }));

    await use_chat.getState().load();

    const messages = use_chat.getState().messages;
    expect(messages[0]).toMatchObject({ role: "user", text: "hello" });
    expect(messages[1]).toMatchObject({ role: "bot", text: "unmatched", linkify: true });
  });

  it("keeps the cached messages when the QA request fails", async () => {
    stub_window({ [CHAT_MESSAGES_KEY]: JSON.stringify(["hello"]) });
    fetch_mock.mockRejectedValue(new Error("offline"));
    const error_spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await use_chat.getState().load();

    expect(use_chat.getState().messages).toHaveLength(1);
    expect(use_chat.getState().qa).toEqual([]);
    expect(use_chat.getState().ready).toBe(true);
    error_spy.mockRestore();
  });

  it("adds, updates and removes messages", () => {
    const store = use_chat.getState();

    const first = store.add_message({
      role: "user",
      text: "question",
      timestamp: 1,
      linkify: false,
    });
    const second = store.add_message({
      role: "bot",
      text: "",
      timestamp: 2,
      linkify: false,
    });

    expect(first).not.toBe(second);
    expect(use_chat.getState().messages).toHaveLength(2);

    store.update_message(second, { text: "answer", linkify: true });
    expect(use_chat.getState().messages[1]).toMatchObject({
      text: "answer",
      linkify: true,
    });

    store.remove_message(first);
    expect(use_chat.getState().messages.map((message) => message.id)).toEqual([second]);
  });

  it("replaces the message collection", () => {
    use_chat.getState().set_messages([
      { id: "a", role: "user", text: "one", timestamp: 1, linkify: false },
    ]);

    expect(use_chat.getState().messages).toHaveLength(1);
    expect(use_chat.getState().messages[0].id).toBe("a");
  });

  it("appends cached messages under the existing key", () => {
    const localStorage = stub_window();

    use_chat.getState().cache_message("first", "user", 10);
    use_chat.getState().cache_message("second", "bot", 20);

    expect(JSON.parse(localStorage.getItem(CHAT_MESSAGES_KEY) ?? "[]")).toEqual([
      { text: "first", role: "user", timestamp: 10 },
      { text: "second", role: "bot", timestamp: 20 },
    ]);
  });

  it("clears messages, the cache and the session", () => {
    const localStorage = stub_window({
      [CHAT_MESSAGES_KEY]: JSON.stringify(["hello"]),
      [CHAT_SESSION_KEY]: "session-1",
    });
    use_chat.setState({
      messages: [{ id: "a", role: "user", text: "hello", timestamp: 1, linkify: false }],
      session_id: "session-1",
      ready: true,
    });

    use_chat.getState().clear_messages();

    expect(use_chat.getState().messages).toEqual([]);
    expect(use_chat.getState().session_id).toBe("");
    expect(localStorage.getItem(CHAT_MESSAGES_KEY)).toBeNull();
    expect(localStorage.getItem(CHAT_SESSION_KEY)).toBeNull();
  });

  it("creates a session id once and reuses it", () => {
    const localStorage = stub_window();

    const first = use_chat.getState().ensure_session();
    const second = use_chat.getState().ensure_session();

    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(localStorage.getItem(CHAT_SESSION_KEY)).toBe(first);
    expect(use_chat.getState().session_id).toBe(first);
  });

  it("persists the panel settings", () => {
    const localStorage = stub_window();

    use_chat.getState().set_visible(true);
    use_chat.getState().set_maximized(true);
    use_chat.getState().set_muted(true);
    use_chat.getState().set_options_collapsed(true);

    expect(localStorage.getItem(CHAT_VISIBLE_KEY)).toBe("true");
    expect(localStorage.getItem(CHAT_MAXIMIZED_KEY)).toBe("true");
    expect(localStorage.getItem(CHAT_MUTED_KEY)).toBe("true");
    expect(localStorage.getItem(CHAT_OPTIONS_KEY)).toBe("true");

    use_chat.getState().set_visible(false);
    expect(localStorage.getItem(CHAT_VISIBLE_KEY)).toBe("false");
    expect(use_chat.getState().visible).toBe(false);
  });
});

"use client";

import { create } from "zustand";
import { fetch_chat_qa, type ChatQaItem } from "@/lib/chat-client";

export type ChatRole = "user" | "bot";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  timestamp: number;
  linkify: boolean;
  clearing?: boolean;
};

type CachedChatMessage =
  | string
  | {
      text?: string;
      role?: string;
      timestamp?: number;
    };

export const CHAT_MESSAGES_KEY = "chatMessagesCache";
export const CHAT_VISIBLE_KEY = "chatboxVisible";
export const CHAT_OPTIONS_KEY = "chatOptionsCollapsed";
export const CHAT_SESSION_KEY = "chatSessionId";
export const CHAT_MUTED_KEY = "chatMuted";
export const CHAT_MAXIMIZED_KEY = "chatMaximized";

interface ChatState {
  messages: ChatMessage[];
  qa: ChatQaItem[];
  session_id: string;
  ready: boolean;
  visible: boolean;
  maximized: boolean;
  muted: boolean;
  options_collapsed: boolean;
  load: () => Promise<void>;
  add_message: (message: Omit<ChatMessage, "id">) => string;
  update_message: (id: string, patch: Partial<ChatMessage>) => void;
  remove_message: (id: string) => void;
  set_messages: (messages: ChatMessage[]) => void;
  cache_message: (message: string, role: ChatRole, timestamp: number) => void;
  clear_cached: () => void;
  clear_messages: () => void;
  ensure_session: () => string;
  set_visible: (visible: boolean) => void;
  set_maximized: (maximized: boolean) => void;
  set_muted: (muted: boolean) => void;
  set_options_collapsed: (collapsed: boolean) => void;
}

function read_storage(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write_storage(key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function remove_storage(key: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    return;
  }
}

function read_cached_messages(): CachedChatMessage[] {
  const raw = read_storage(CHAT_MESSAGES_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CachedChatMessage[]) : [];
  } catch {
    return [];
  }
}

function create_session_id(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function hydrated_messages(qa: ChatQaItem[]): ChatMessage[] {
  const known_questions = new Set(qa.map((item) => item.question));
  const messages: ChatMessage[] = [];

  read_cached_messages().forEach((entry, index) => {
    if (typeof entry === "string") {
      const is_user = known_questions.has(entry);
      messages.push({
        id: `cached-${index}`,
        role: is_user ? "user" : "bot",
        text: entry,
        timestamp: Date.now(),
        linkify: !is_user,
      });
      return;
    }

    if (!entry || typeof entry !== "object") {
      return;
    }

    const role: ChatRole = entry.role === "user" ? "user" : "bot";
    messages.push({
      id: `cached-${index}`,
      role,
      text: typeof entry.text === "string" ? entry.text : "",
      timestamp: typeof entry.timestamp === "number" ? entry.timestamp : Date.now(),
      linkify: role === "bot",
    });
  });

  return messages;
}

let message_counter = 0;

export const use_chat = create<ChatState>((set, get) => ({
  messages: [],
  qa: [],
  session_id: "",
  ready: false,
  visible: false,
  maximized: false,
  muted: false,
  options_collapsed: false,
  load: async () => {
    let qa: ChatQaItem[] = [];
    try {
      qa = await fetch_chat_qa();
    } catch (error) {
      console.error("Failed to load QA data:", error);
    }

    set({
      qa,
      messages: hydrated_messages(qa),
      session_id: get().ensure_session(),
      visible: read_storage(CHAT_VISIBLE_KEY) === "true",
      maximized: read_storage(CHAT_MAXIMIZED_KEY) === "true",
      muted: read_storage(CHAT_MUTED_KEY) === "true",
      options_collapsed: read_storage(CHAT_OPTIONS_KEY) === "true",
      ready: true,
    });
  },
  add_message: (message) => {
    message_counter += 1;
    const id = `chat-${message_counter}`;
    set((state) => ({ messages: [...state.messages, { ...message, id }] }));
    return id;
  },
  update_message: (id, patch) =>
    set((state) => ({
      messages: state.messages.map((message) =>
        message.id === id ? { ...message, ...patch } : message,
      ),
    })),
  remove_message: (id) =>
    set((state) => ({ messages: state.messages.filter((message) => message.id !== id) })),
  set_messages: (messages) => set({ messages }),
  cache_message: (message, role, timestamp) => {
    const cached = read_cached_messages();
    cached.push({ text: message, role, timestamp });
    write_storage(CHAT_MESSAGES_KEY, JSON.stringify(cached));
  },
  clear_cached: () => {
    remove_storage(CHAT_MESSAGES_KEY);
    remove_storage(CHAT_SESSION_KEY);
    set({ session_id: "" });
  },
  clear_messages: () => {
    get().clear_cached();
    set({ messages: [] });
  },
  ensure_session: () => {
    const current = get().session_id || read_storage(CHAT_SESSION_KEY);
    if (current) {
      if (current !== get().session_id) {
        set({ session_id: current });
      }
      return current;
    }
    const session_id = create_session_id();
    write_storage(CHAT_SESSION_KEY, session_id);
    set({ session_id });
    return session_id;
  },
  set_visible: (visible) => {
    write_storage(CHAT_VISIBLE_KEY, String(visible));
    set({ visible });
  },
  set_maximized: (maximized) => {
    write_storage(CHAT_MAXIMIZED_KEY, String(maximized));
    set({ maximized });
  },
  set_muted: (muted) => {
    write_storage(CHAT_MUTED_KEY, String(muted));
    set({ muted });
  },
  set_options_collapsed: (collapsed) => {
    write_storage(CHAT_OPTIONS_KEY, String(collapsed));
    set({ options_collapsed: collapsed });
  },
}));

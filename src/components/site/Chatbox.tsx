"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { PROFILE_IMAGE } from "@/core/configurations";
import {
  fetch_chat_qa,
  send_chat_message,
  stream_chat_message,
  type ChatQaItem,
} from "@/lib/chat-client";

type Translate = (msgid: string) => string;

type ChatRole = "user" | "bot";

type ChatMessage = {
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

type SpeechRecognitionResultLike = {
  0: { transcript: string };
  length: number;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorEventLike = {
  error?: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const CACHE_MESSAGES = "chatMessagesCache";
const CACHE_VISIBLE = "chatboxVisible";
const CACHE_OPTIONS = "chatOptionsCollapsed";
const CACHE_SESSION = "chatSessionId";
const CACHE_MUTED = "chatMuted";
const CACHE_MAXIMIZED = "chatMaximized";

const CHATBOX_ANIM_MS = 550;
const TYPING_TICK_MS = 16;
const TYPING_CHARS_PER_TICK = 3;
const CLEAR_DELAY_STEP = 90;
const CLEAR_MAX_DELAY_STEPS = 14;

const EMOJIS = ["😀", "😂", "😍", "😎", "🥹", "🔥", "✨", "👏", "❤️", "👍", "🙏", "🎉"];

function read_cached_messages(): CachedChatMessage[] {
  try {
    const raw = localStorage.getItem(CACHE_MESSAGES);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as CachedChatMessage[]) : [];
  } catch {
    return [];
  }
}

function cache_chat_message(message: string, role: ChatRole, timestamp: number): void {
  try {
    const cached = read_cached_messages();
    cached.push({ text: message, role, timestamp });
    localStorage.setItem(CACHE_MESSAGES, JSON.stringify(cached));
  } catch {
    void 0;
  }
}

function get_chat_session_id(): string {
  let session_id = localStorage.getItem(CACHE_SESSION);
  if (!session_id) {
    session_id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CACHE_SESSION, session_id);
  }
  return session_id;
}

function format_chat_time(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function speech_locale_for(locale: string): string {
  const map: Record<string, string> = {
    ceb: "ceb-PH",
    fil_ph: "fil-PH",
    fil: "fil-PH",
    fr: "fr-FR",
    en: "en-US",
  };
  return map[locale.toLowerCase()] ?? "en-US";
}

function speech_allowed_for(locale: string): boolean {
  return /^en([-_]|$)/.test(locale.toLowerCase());
}

function get_speech_recognition(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

function absolute_url(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  if (typeof window === "undefined") {
    return url;
  }
  return window.location.origin + (url.startsWith("/") ? url : `/${url}`);
}

function render_linkified(text: string): ReactNode {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^)\s]+)\)|https?:\/\/[^\s<>"']+/g;
  const nodes: ReactNode[] = [];
  let last_index = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last_index) {
      nodes.push(text.slice(last_index, match.index));
    }
    if (match[1] && match[2]) {
      nodes.push(
        <a
          key={`${match.index}-markdown`}
          href={absolute_url(match[2])}
          target="_blank"
          rel="noopener noreferrer"
        >
          {match[1]}
        </a>,
      );
    } else {
      const url = match[0].replace(/[.,;:!?]+$/, "");
      nodes.push(
        <a
          key={`${match.index}-url`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {url}
        </a>,
      );
    }
    last_index = pattern.lastIndex;
  }

  if (last_index < text.length) {
    nodes.push(text.slice(last_index));
  }

  return nodes.length ? nodes : text;
}

function load_cached_messages(qa: ChatQaItem[]): ChatMessage[] {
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

export function Chatbox({ t, locale }: { t: Translate; locale: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [qa, setQa] = useState<ChatQaItem[]>([]);
  const [ready, setReady] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [optionsCollapsed, setOptionsCollapsed] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [typingEffect, setTypingEffect] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micRecording, setMicRecording] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  const [micHint, setMicHint] = useState("");
  const [thinkingDots, setThinkingDots] = useState(0);
  const [iconHidden, setIconHidden] = useState(false);
  const [clearing, setClearing] = useState(false);

  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTokenRef = useRef(0);
  const typingMessageIdRef = useRef<string | null>(null);
  const typingFullTextRef = useRef("");
  const typingIndexRef = useRef(0);
  const micHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const busyRef = useRef(false);
  const openRef = useRef(false);
  const mutedRef = useRef(false);
  const micPermissionRef = useRef("prompt");
  const messageIdRef = useRef(0);

  const speechAllowed = speech_allowed_for(locale);
  const stopVisible = busy || speaking || streaming || typingEffect;
  const clearVisible = messages.length > 0 && !clearing;
  const showHelp = messages.length === 0 && !typing;
  const placeholder =
    micHint ||
    (busy
      ? `${t("chat_typing_message")}${".".repeat(thinkingDots)}`
      : t("chat_input_placeholder"));

  const next_message_id = (): string => {
    messageIdRef.current += 1;
    return `chat-${messageIdRef.current}`;
  };

  const add_message = (message: Omit<ChatMessage, "id">): string => {
    const id = next_message_id();
    setMessages((current) => [...current, { ...message, id }]);
    return id;
  };

  const update_message = (id: string, patch: Partial<ChatMessage>): void => {
    setMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, ...patch } : message)),
    );
  };

  const stop_speech = (): void => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const speak = (text: string): void => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (mutedRef.current || !text || !speechAllowed) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const language = speech_locale_for(locale);
    const voices = window.speechSynthesis.getVoices();
    const male_voice = voices.find((voice) => {
      const gendered = voice as SpeechSynthesisVoice & { gender?: string };
      return (
        voice.lang === language &&
        (voice.name.toLowerCase().includes("male") || gendered.gender === "male")
      );
    });

    if (male_voice) {
      utterance.voice = male_voice;
    } else {
      utterance.lang = language;
    }

    utterance.pitch = 1;
    utterance.rate = 1;
    utterance.volume = 1;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const finish_typing_effect = (): void => {
    typingTokenRef.current += 1;
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    const id = typingMessageIdRef.current;
    const text = typingFullTextRef.current;
    if (id && text) {
      update_message(id, { text, linkify: true });
    }
    typingMessageIdRef.current = null;
    typingFullTextRef.current = "";
    typingIndexRef.current = 0;
    setTypingEffect(false);
  };

  const cancel_typing_effect = (): void => {
    typingTokenRef.current += 1;
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    typingMessageIdRef.current = null;
    typingFullTextRef.current = "";
    typingIndexRef.current = 0;
    setTypingEffect(false);
  };

  const start_typing_effect = (id: string, text: string): void => {
    typingTokenRef.current += 1;
    const token = typingTokenRef.current;
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    typingMessageIdRef.current = id;
    typingFullTextRef.current = text;
    typingIndexRef.current = 0;
    setTypingEffect(true);

    const step = (): void => {
      if (typingTokenRef.current !== token) {
        return;
      }
      const next = Math.min(typingIndexRef.current + TYPING_CHARS_PER_TICK, text.length);
      typingIndexRef.current = next;
      update_message(id, { text: text.slice(0, next) });
      if (next < text.length) {
        typingTimerRef.current = setTimeout(step, TYPING_TICK_MS);
      } else {
        typingTimerRef.current = null;
        typingMessageIdRef.current = null;
        typingFullTextRef.current = "";
        setTypingEffect(false);
        update_message(id, { linkify: true });
      }
    };

    step();
  };

  const stop_mic = (): void => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        void 0;
      }
      recognitionRef.current = null;
    }
    setMicRecording(false);
  };

  const flash_mic_hint = (message: string): void => {
    setMicHint(message);
    if (micHintTimerRef.current) {
      clearTimeout(micHintTimerRef.current);
    }
    micHintTimerRef.current = setTimeout(() => {
      micHintTimerRef.current = null;
      setMicHint("");
    }, 4000);
  };

  const apply_transcript = (transcript: string): void => {
    if (!transcript) {
      return;
    }
    setInput((current) => (current ? `${current} ${transcript}` : transcript));
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const toggle_mic = (): void => {
    const Recognition = get_speech_recognition();
    if (!Recognition) {
      return;
    }

    if (recognitionRef.current) {
      stop_mic();
      return;
    }

    if (micPermissionRef.current === "denied") {
      console.error("[chat-mic] microphone permission denied");
      flash_mic_hint(t("chat_mic_denied"));
      return;
    }

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    let retried_language = false;
    let captured = "";
    recognition.lang = speech_locale_for(locale);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      captured = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ");
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setMicRecording(false);
      if (captured) {
        apply_transcript(captured);
        captured = "";
      }
    };

    recognition.onerror = (event) => {
      if (!retried_language && event?.error === "language-not-supported") {
        retried_language = true;
        try {
          recognition.lang = "en-US";
          recognition.start();
          return;
        } catch {
          void 0;
        }
      }
      console.error("[chat-mic] recognition error:", event?.error || event);
      if (event?.error === "not-allowed") {
        flash_mic_hint(t("chat_mic_denied"));
      }
      recognitionRef.current = null;
      setMicRecording(false);
    };

    try {
      recognition.start();
      setMicRecording(true);
    } catch (error) {
      console.error("[chat-mic] failed to start:", error);
      recognitionRef.current = null;
      setMicRecording(false);
    }
  };

  const set_options_collapsed = (collapsed: boolean, persist = true): void => {
    setOptionsCollapsed(collapsed);
    if (persist) {
      localStorage.setItem(CACHE_OPTIONS, String(collapsed));
    }
  };

  const toggle_options = (): void => {
    set_options_collapsed(!optionsCollapsed);
  };

  const toggle_mute = (): void => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    localStorage.setItem(CACHE_MUTED, String(next));
    if (next) {
      stop_speech();
    }
  };

  const toggle_maximize = (): void => {
    const next = !maximized;
    setMaximized(next);
    localStorage.setItem(CACHE_MAXIMIZED, String(next));
  };

  const toggle_open = (): void => {
    if (animTimerRef.current) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }

    if (openRef.current) {
      openRef.current = false;
      setOpening(false);
      setClosing(true);
      localStorage.setItem(CACHE_VISIBLE, "false");
      stop_speech();
      animTimerRef.current = setTimeout(() => {
        animTimerRef.current = null;
        setClosing(false);
        setRendered(false);
      }, CHATBOX_ANIM_MS);
      return;
    }

    openRef.current = true;
    setRendered(true);
    setClosing(false);
    setOpening(true);
    localStorage.setItem(CACHE_VISIBLE, "true");
    animTimerRef.current = setTimeout(() => {
      animTimerRef.current = null;
      setOpening(false);
    }, CHATBOX_ANIM_MS);
  };

  const fetch_answer = async (
    message: string,
    on_token: (text: string) => void,
  ): Promise<string | null> => {
    let streamed = false;
    const forward = (text: string): void => {
      streamed = true;
      on_token(text);
    };
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await stream_chat_message(
        message,
        get_chat_session_id(),
        forward,
        controller.signal,
      );
      if (data?.answer) {
        return data.answer;
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return null;
      }
      console.error("Failed to stream chat answer:", error);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }

    if (streamed || controller.signal.aborted) {
      return null;
    }

    try {
      const data = await send_chat_message(message, get_chat_session_id());
      return data?.answer || null;
    } catch (error) {
      console.error("Failed to fetch chat answer:", error);
      return null;
    }
  };

  const run_bot_reply = async (message: string, request_id: number): Promise<void> => {
    setTyping(true);
    let stream_id: string | null = null;
    let streamed_text = "";
    let stream_timestamp = 0;

    const on_token = (text: string): void => {
      if (requestIdRef.current !== request_id) {
        return;
      }
      let active_id = stream_id;
      if (!active_id) {
        stream_timestamp = Date.now();
        active_id = add_message({
          role: "bot",
          text: "",
          timestamp: stream_timestamp,
          linkify: false,
        });
        stream_id = active_id;
        setTyping(false);
        setStreaming(true);
      }
      streamed_text += text;
      update_message(active_id, { text: streamed_text });
    };

    const answer = await fetch_answer(message, on_token);
    if (requestIdRef.current !== request_id) {
      return;
    }

    setTyping(false);
    setStreaming(false);

    const final_text = (answer || streamed_text || "").trim();
    const active_stream_id = stream_id;
    if (!final_text) {
      return;
    }

    const bot_timestamp = active_stream_id ? stream_timestamp : Date.now();
    if (active_stream_id) {
      update_message(active_stream_id, { text: final_text, linkify: true });
    } else {
      const id = add_message({
        role: "bot",
        text: "",
        timestamp: bot_timestamp,
        linkify: false,
      });
      start_typing_effect(id, final_text);
    }

    speak(final_text);
    cache_chat_message(final_text, "bot", bot_timestamp);
  };

  const submit_message = async (message: string): Promise<void> => {
    if (!message || busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    set_options_collapsed(true);
    setEmojiOpen(false);

    const request_id = requestIdRef.current + 1;
    requestIdRef.current = request_id;
    const timestamp = Date.now();
    add_message({ role: "user", text: message, timestamp, linkify: false });
    cache_chat_message(message, "user", timestamp);

    try {
      await run_bot_reply(message, request_id);
    } finally {
      if (requestIdRef.current === request_id) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const handle_send = (): void => {
    const value = input.trim();
    if (!value || busyRef.current) {
      return;
    }
    setInput("");
    void submit_message(value);
  };

  const handle_keydown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (busyRef.current) {
        return;
      }
      handle_send();
    }
  };

  const handle_option = (question: string): void => {
    void submit_message(question);
  };

  const handle_stop = (): void => {
    requestIdRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    finish_typing_effect();
    stop_speech();
    setTyping(false);
    setStreaming(false);
    busyRef.current = false;
    setBusy(false);
  };

  const clear_chat = (): void => {
    requestIdRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    cancel_typing_effect();
    stop_speech();
    setTyping(false);
    setStreaming(false);
    busyRef.current = false;
    setBusy(false);

    try {
      localStorage.removeItem(CACHE_MESSAGES);
      localStorage.removeItem(CACHE_SESSION);
    } catch {
      void 0;
    }

    if (messages.length === 0) {
      setClearing(false);
      return;
    }

    setClearing(true);
    setMessages((current) => current.map((message) => ({ ...message, clearing: true })));

    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
    }
    const delay = Math.min(messages.length, CLEAR_MAX_DELAY_STEPS) * CLEAR_DELAY_STEP + 500;
    clearTimerRef.current = setTimeout(() => {
      clearTimerRef.current = null;
      setMessages([]);
      setClearing(false);
    }, delay);
  };

  const insert_emoji = (emoji: string): void => {
    const element = inputRef.current;
    if (!element) {
      return;
    }
    const value = input;
    const start = typeof element.selectionStart === "number" ? element.selectionStart : value.length;
    const end = typeof element.selectionEnd === "number" ? element.selectionEnd : value.length;
    const next_value = value.slice(0, start) + emoji + value.slice(end);
    setInput(next_value);
    const next_position = start + emoji.length;
    window.requestAnimationFrame(() => {
      element.focus();
      try {
        element.setSelectionRange(next_position, next_position);
      } catch {
        void 0;
      }
    });
  };

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      let qa_data: ChatQaItem[] = [];
      try {
        qa_data = await fetch_chat_qa();
      } catch (error) {
        console.error("Failed to load QA data:", error);
      }
      if (cancelled) {
        return;
      }

      const visible = localStorage.getItem(CACHE_VISIBLE) === "true";
      const is_maximized = localStorage.getItem(CACHE_MAXIMIZED) === "true";
      const is_muted = localStorage.getItem(CACHE_MUTED) === "true";
      const is_collapsed = localStorage.getItem(CACHE_OPTIONS) === "true";

      setQa(qa_data);
      setMessages(load_cached_messages(qa_data));
      openRef.current = visible;
      mutedRef.current = is_muted;
      setRendered(visible);
      setMaximized(is_maximized);
      setMuted(is_muted);
      setOptionsCollapsed(is_collapsed);
      setReady(true);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setMicSupported(Boolean(get_speech_recognition()));
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) {
      return;
    }
    let status: PermissionStatus | null = null;
    const update = (): void => {
      micPermissionRef.current = status?.state ?? "prompt";
    };
    const query = navigator.permissions.query as (
      descriptor: { name: string },
    ) => Promise<PermissionStatus>;
    query({ name: "microphone" })
      .then((result) => {
        status = result;
        update();
        result.addEventListener("change", update);
      })
      .catch(() => {
        void 0;
      });
    return () => {
      status?.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const sync = (): void => {
      const height = window.visualViewport?.height || window.innerHeight;
      document.documentElement.style.setProperty(
        "--chat-viewport-height",
        `${Math.round(height)}px`,
      );
    };
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
    };
  }, []);

  useEffect(() => {
    const update = (): void => {
      if (window.innerWidth > 768) {
        setIconHidden(false);
        return;
      }
      const footer = document.querySelector("footer");
      if (!footer) {
        setIconHidden(false);
        return;
      }
      setIconHidden(footer.getBoundingClientRect().top < window.innerHeight);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const element = messagesRef.current;
    if (!element) {
      return;
    }
    element.scrollTo({
      top: element.scrollHeight,
      behavior: streaming ? "auto" : "smooth",
    });
  }, [messages, typing, streaming]);

  useEffect(() => {
    if (!busy) {
      setThinkingDots(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingDots((value) => (value + 1) % 4);
    }, 400);
    return () => {
      window.clearInterval(timer);
    };
  }, [busy]);

  useEffect(() => {
    if (!emojiOpen) {
      return;
    }
    const on_click = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (target.closest(".chatbox-composer-input")) {
        return;
      }
      setEmojiOpen(false);
    };
    const on_key = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setEmojiOpen(false);
      }
    };
    document.addEventListener("click", on_click);
    document.addEventListener("keydown", on_key);
    return () => {
      document.removeEventListener("click", on_click);
      document.removeEventListener("keydown", on_key);
    };
  }, [emojiOpen]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) {
        clearTimeout(animTimerRef.current);
      }
      if (clearTimerRef.current) {
        clearTimeout(clearTimerRef.current);
      }
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
      if (micHintTimerRef.current) {
        clearTimeout(micHintTimerRef.current);
      }
      abortRef.current?.abort();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          void 0;
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <div className="chatbox-container">
      <div className={iconHidden ? "chatbox-icon hide" : "chatbox-icon"}>
        <button
          type="button"
          className="chatbox-launch-btn"
          aria-label={t("chat_icon_alt")}
          onClick={toggle_open}
        >
          <ion-icon
            className="chatbox-launch-icon"
            name="chatbubbles-outline"
            aria-hidden="true"
          />
        </button>
      </div>
      <div
        id="chatboxModal"
        className={`chatbox-modal${opening ? " chatbox-modal--opening" : ""}${
          closing ? " chatbox-modal--closing" : ""
        }${maximized ? " is-maximized" : ""}`}
        style={{ display: rendered ? "flex" : "none" }}
      >
        {!ready ? (
          <div className="dots-loader" style={{ display: "flex" }}>
            <div className="dot" />
            <div className="dot" />
            <div className="dot" />
          </div>
        ) : null}
        <div
          className="chatbox-header"
          style={{ display: ready ? "flex" : "none" }}
        >
          <div className="chatbox-header-meta">
            <span className="chatbox-avatar" aria-hidden="true">
              <img
                src={PROFILE_IMAGE}
                alt=""
                className="chatbox-avatar__img"
                loading="lazy"
                decoding="async"
              />
            </span>
            <div className="chatbox-header-text">
              <span className="chatbox-title">{t("chat_title")}</span>
              <span className="chatbox-status">
                <span className="chatbox-status-dot" aria-hidden="true" />
                {t("chat_status_online")}
              </span>
            </div>
          </div>
          <div className="chatbox-header-actions">
            <button
              type="button"
              className="chatbox-mute-toggle"
              id="chatMuteToggle"
              aria-label={t(muted ? "chat_unmute_aria" : "chat_mute_aria")}
              aria-pressed={muted}
              style={{ display: speechAllowed ? undefined : "none" }}
              onClick={toggle_mute}
            >
              <ion-icon name={muted ? "volume-mute-outline" : "volume-high-outline"} />
            </button>
            <button
              type="button"
              className="chatbox-maximize-toggle"
              id="chatMaximizeToggle"
              aria-label={t(maximized ? "chat_minimize_aria" : "chat_maximize_aria")}
              aria-pressed={maximized}
              onClick={toggle_maximize}
            >
              <ion-icon name={maximized ? "contract-outline" : "expand-outline"} />
            </button>
            <button
              type="button"
              className="chatbox-close"
              aria-label={t("chat_close_aria")}
              onClick={toggle_open}
            >
              ×
            </button>
          </div>
        </div>
        <div
          className="chatbox-body"
          style={{ display: ready ? "flex" : "none" }}
        >
          {showHelp ? (
            <div className="chatbox-help-card">
              <p className="chatbox-help">{t("chat_help_message")}</p>
            </div>
          ) : null}
          <div id="chatMessages" ref={messagesRef} className="chat-messages">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`chat-message-row ${
                  message.role === "user" ? "is-user" : "is-bot"
                }${message.clearing ? " chat-message-row--clearing" : ""}`}
                style={
                  message.clearing
                    ? {
                        animationDelay: `${
                          Math.min(messages.length - 1 - index, CLEAR_MAX_DELAY_STEPS) *
                          CLEAR_DELAY_STEP
                        }ms`,
                      }
                    : undefined
                }
              >
                <div className="chat-message-meta">
                  <span className="chat-message-meta__name">
                    {t(message.role === "user" ? "chat_role_you" : "chat_role_bot")}
                  </span>
                  <span className="chat-message-meta__dot">•</span>
                  <span className="chat-message-meta__time">
                    {format_chat_time(message.timestamp)}
                  </span>
                </div>
                <div
                  className={`chat-message ${
                    message.role === "user"
                      ? "chat-message-header"
                      : "chat-message-answer"
                  }`}
                  style={
                    message.role === "user"
                      ? { backgroundColor: "transparent" }
                      : undefined
                  }
                >
                  {message.role === "user"
                    ? `${t("chat_question_prefix")}${message.text}`
                    : message.linkify
                      ? render_linkified(message.text)
                      : message.text}
                </div>
              </div>
            ))}
            {typing ? (
              <div className="chat-message-row is-bot chat-message-row--typing">
                <div className="chat-message-meta">
                  <span className="chat-message-meta__name">{t("chat_role_bot")}</span>
                  <span className="chat-message-meta__dot">•</span>
                  <span className="chat-message-meta__time">
                    {format_chat_time(Date.now())}
                  </span>
                </div>
                <div className="chat-message chat-message-answer">
                  <span
                    className="chat-typing-indicator"
                    aria-label={t("chat_typing_aria")}
                  >
                    <span className="chat-typing-indicator__dot" />
                    <span className="chat-typing-indicator__dot" />
                    <span className="chat-typing-indicator__dot" />
                  </span>
                </div>
              </div>
            ) : null}
          </div>
          <div
            id="chatOptionsPanel"
            className={
              optionsCollapsed
                ? "chat-options-panel is-collapsed"
                : "chat-options-panel"
            }
            style={{ display: busy ? "none" : undefined }}
          >
            <button
              type="button"
              id="chatOptionsToggle"
              className="chat-options-toggle"
              aria-controls="chatOptions"
              aria-expanded={!optionsCollapsed}
              onClick={toggle_options}
            >
              <span className="chat-options-toggle__label">
                {t("chat_quick_questions")}
              </span>
              <span id="chatOptionsCount" className="chat-options-toggle__count">
                {Math.min(qa.length, 10)}
              </span>
              <ion-icon
                className="chat-options-toggle__icon"
                name="chevron-down-outline"
              />
            </button>
            <div className="chat-options grid" id="chatOptions">
              {qa.slice(0, 10).map((item, index) => (
                <button
                  key={`${item.question}-${index}`}
                  type="button"
                  onClick={() => handle_option(item.question)}
                >
                  {item.display_question || item.question}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="chatbox-footer">
          <div className="chatbox-composer">
            <div className="chatbox-composer-input">
              <input
                ref={inputRef}
                id="chatInput"
                className="chatbox-input"
                type="text"
                placeholder={placeholder}
                autoComplete="off"
                value={input}
                disabled={busy}
                aria-disabled={busy}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handle_keydown}
              />
              <button
                type="button"
                className={
                  micRecording ? "chatbox-mic-btn is-recording" : "chatbox-mic-btn"
                }
                id="chatMicToggle"
                aria-label={t("chat_mic_aria")}
                aria-pressed={micRecording}
                style={{ display: micSupported ? undefined : "none" }}
                onClick={toggle_mic}
              >
                <ion-icon name={micRecording ? "mic" : "mic-outline"} />
              </button>
              <button
                type="button"
                className="chatbox-emoji-btn"
                id="chatEmojiToggle"
                aria-label={t("Modal_Insert_Emoji")}
                aria-expanded={emojiOpen}
                disabled={busy}
                onClick={() => setEmojiOpen((value) => !value)}
              >
                <ion-icon name="happy-outline" />
              </button>
              <div
                className="chatbox-emoji-picker"
                id="chatEmojiPicker"
                hidden={!emojiOpen}
              >
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insert_emoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
            <button
              id="sendChat"
              type="button"
              className={busy ? "chatbox-send is-loading" : "chatbox-send"}
              aria-busy={busy}
              disabled={busy}
              hidden={stopVisible}
              onClick={handle_send}
            >
              <ion-icon name="paper-plane-outline" aria-hidden="true" />
              <span>{t("chat_send_button")}</span>
              <span className="chatbox-send__loader" aria-hidden="true">
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
              </span>
            </button>
            <button
              id="stopChat"
              type="button"
              className="chatbox-stop"
              aria-label="Stop response"
              hidden={!stopVisible}
              onClick={handle_stop}
            >
              <ion-icon name="stop-circle-outline" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </div>
          <button
            id="clearChat"
            type="button"
            style={{ display: clearVisible ? "block" : "none" }}
            onClick={clear_chat}
          >
            {t("chat_clear_button")}
          </button>
        </div>
      </div>
    </div>
  );
}

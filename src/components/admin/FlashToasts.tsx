"use client";

import { useEffect, useRef } from "react";
import type { FlashMessage } from "@/security/flash";

const TOAST_TYPES: Record<string, string> = {
  success: "success",
  danger: "error",
  error: "error",
  warning: "warning",
  info: "info",
};

const MAX_ATTEMPTS = 60;
const RETRY_INTERVAL_MS = 100;
const SHOWN_KEY = "portfolio_flash_shown";
const SHOWN_LIMIT = 100;

function read_shown(): string[] {
  try {
    const raw = window.sessionStorage.getItem(SHOWN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function mark_shown(ids: string[]): void {
  try {
    const next = [...read_shown(), ...ids].slice(-SHOWN_LIMIT);
    window.sessionStorage.setItem(SHOWN_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

function unseen(messages: FlashMessage[]): FlashMessage[] {
  const shown = new Set(read_shown());
  return messages.filter((entry) => !shown.has(entry.id));
}

function toast_type(category: string): string {
  return TOAST_TYPES[category] ?? "info";
}

function show_flashes(messages: FlashMessage[], attempt: number): void {
  if (!messages.length) {
    return;
  }

  const show_toast = (window as unknown as Record<string, unknown>).showToast;

  if (typeof show_toast !== "function") {
    if (attempt >= MAX_ATTEMPTS) {
      return;
    }
    window.setTimeout(() => show_flashes(messages, attempt + 1), RETRY_INTERVAL_MS);
    return;
  }

  const notify = show_toast as (message: string, options?: Record<string, unknown>) => void;
  mark_shown(messages.map((entry) => entry.id));
  for (const entry of messages) {
    notify(entry.message, { type: toast_type(entry.category) });
  }
}

export function FlashToasts({ messages }: { messages: FlashMessage[] }) {
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current || !messages.length) {
      return;
    }
    shown.current = true;
    document.cookie = "portfolio_flash=; Max-Age=0; path=/";
    show_flashes(unseen(messages), 0);
  }, [messages]);

  return null;
}

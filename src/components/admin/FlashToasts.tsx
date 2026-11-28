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

function toast_type(category: string): string {
  return TOAST_TYPES[category] ?? "info";
}

function show_flashes(messages: FlashMessage[], attempt: number): void {
  const show_toast = (window as unknown as Record<string, unknown>).showToast;

  if (typeof show_toast !== "function") {
    if (attempt >= MAX_ATTEMPTS) {
      return;
    }
    window.setTimeout(() => show_flashes(messages, attempt + 1), RETRY_INTERVAL_MS);
    return;
  }

  const notify = show_toast as (message: string, options?: Record<string, unknown>) => void;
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
    show_flashes(messages, 0);
  }, [messages]);

  return null;
}

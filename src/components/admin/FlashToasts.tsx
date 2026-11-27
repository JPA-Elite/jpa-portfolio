"use client";

import { useEffect } from "react";
import type { FlashMessage } from "@/security/flash";

export function FlashToasts({ messages }: { messages: FlashMessage[] }) {
  useEffect(() => {
    if (!messages.length) {
      return;
    }
    document.cookie = "portfolio_flash=; Max-Age=0; path=/";
  }, [messages.length]);

  if (!messages.length) {
    return null;
  }

  return (
    <div className="flash-toasts">
      {messages.map((entry, index) => (
        <div key={index} className={`flash-toast flash-toast--${entry.category}`}>
          {entry.message}
        </div>
      ))}
    </div>
  );
}

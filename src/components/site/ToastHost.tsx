"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastOptions {
  type?: ToastType;
  title?: string;
  duration?: number;
  position?: string;
  dismissible?: boolean;
}

interface ToastItem {
  id: number;
  message: string;
  title: string;
  type: ToastType;
  position: string;
  duration: number;
  dismissible: boolean;
}

declare global {
  interface Window {
    showToast?: (message: string, options?: ToastOptions) => void;
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
  }
}

const DEFAULTS = {
  type: "info" as ToastType,
  title: "",
  duration: 6000,
  position: "top-right",
  dismissible: true,
};

const ICONS: Record<ToastType, string> = {
  success: "OK",
  error: "!",
  warning: "!",
  info: "i",
};

const EMPTY: ToastItem[] = [];
let items: ToastItem[] = EMPTY;
let next_id = 1;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function get_snapshot(): ToastItem[] {
  return items;
}

function get_server_snapshot(): ToastItem[] {
  return EMPTY;
}

function dismiss_toast(id: number): void {
  items = items.filter((item) => item.id !== id);
  emit();
}

function show_toast(message: string, options: ToastOptions = {}): void {
  if (!message) return;
  const config = { ...DEFAULTS, ...options };
  items = [
    ...items,
    {
      id: next_id,
      message,
      title: config.title,
      type: config.type,
      position: config.position,
      duration: config.duration,
      dismissible: config.dismissible,
    },
  ];
  next_id += 1;
  emit();
}

function Toast({ item }: { item: ToastItem }) {
  useEffect(() => {
    if (item.duration <= 0) return;
    const timer = setTimeout(() => dismiss_toast(item.id), item.duration);
    return () => clearTimeout(timer);
  }, [item.duration, item.id]);

  return (
    <div className={`toast-item toast-${item.type} toast-show`}>
      <div className="toast-icon" aria-hidden="true">
        {ICONS[item.type] ?? ICONS.info}
      </div>
      <div className="toast-body">
        {item.title ? <div className="toast-title">{item.title}</div> : null}
        <div className="toast-message">{item.message}</div>
      </div>
      {item.dismissible ? (
        <button
          className="toast-close"
          type="button"
          aria-label="Close"
          onClick={() => dismiss_toast(item.id)}
        >
          x
        </button>
      ) : null}
    </div>
  );
}

export function ToastHost() {
  const toasts = useSyncExternalStore(subscribe, get_snapshot, get_server_snapshot);

  useEffect(() => {
    window.showToast = show_toast;
    window.notify = (message, type = "info", options = {}) => {
      show_toast(message, { type: type as ToastType, ...options });
    };
  }, []);

  useEffect(() => {
    const readFlashMessages = async () => {
      try {
        // Use fetch to get flash messages from the API route instead of direct import
        const response = await fetch("/api/flash-messages", {
          credentials: "include",
        });
        const data = await response.json();

        if (data && data.length > 0) {
          for (const flash of data) {
            show_toast(flash.message, { type: flash.category as ToastType, duration: 8000 });
          }
          // Clear the flash cookie after displaying
          fetch("/api/clear-flash", {
            method: "POST",
            credentials: "include",
          });
        }
      } catch (error) {
        console.error("Error reading flash messages:", error);
      }
    };

    readFlashMessages();
  }, []);

  const positions = [...new Set(toasts.map((toast) => toast.position))];
  return (
    <>
      {positions.map((position) => (
        <div key={position} className="toast-host" data-position={position}>
          {toasts
            .filter((toast) => toast.position === position)
            .map((toast) => (
              <Toast key={toast.id} item={toast} />
            ))}
        </div>
      ))}
    </>
  );
}

export const useFlashMessages = (): {
  show: (message: string, type: ToastType) => void;
  clear: () => void;
} => {
  const [flashDisplayed, setFlashDisplayed] = useState<boolean>(false);

  const showFromFlash = (message: string, type: ToastType) => {
    show_toast(message, { type, duration: 8000 });
  };

  useEffect(() => {
    if (flashDisplayed) return;

    const readFlashMessages = async () => {
      try {
        // Use fetch to get flash messages from the API route instead of direct import
        const response = await fetch("/api/flash-messages", {
          credentials: "include",
        });
        const data = await response.json();

        if (data && data.length > 0 && !flashDisplayed) {
          for (const flash of data) {
            showFromFlash(flash.message, flash.category as ToastType);
          }
          // Clear the flash cookie after displaying
          fetch("/api/clear-flash", {
            method: "POST",
            credentials: "include",
          });
          setFlashDisplayed(true);
        }
      } catch (error) {
        console.error("Error reading flash messages:", error);
      }
    };

    readFlashMessages();
  }, [flashDisplayed]);

  return { show: showFromFlash, clear: () => setFlashDisplayed(true) };
};
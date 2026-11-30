"use client";

import { useEffect } from "react";

export const SESSION_EXPIRED_MESSAGE = "Your session expired. Please log in again.";
const REDIRECT_DELAY_MS = 1500;
const LOGIN_PATH = "/admin/login";

let redirecting = false;

function request_path(input: RequestInfo | URL): string {
  const raw =
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    return new URL(raw, window.location.origin).pathname;
  } catch {
    return "";
  }
}

export function AdminSessionGuard() {
  useEffect(() => {
    const original_fetch = window.fetch;

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await original_fetch(input, init);

      if (
        response.status === 401 &&
        !redirecting &&
        request_path(input).startsWith("/admin/api/")
      ) {
        redirecting = true;
        window.notify?.(SESSION_EXPIRED_MESSAGE, "warning", { duration: 0 });
        setTimeout(() => {
          window.location.assign(LOGIN_PATH);
        }, REDIRECT_DELAY_MS);
      }

      return response;
    };

    return () => {
      window.fetch = original_fetch;
    };
  }, []);

  return null;
}

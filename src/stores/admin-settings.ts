"use client";

import { create } from "zustand";

export interface OtpEmailResponse {
  ok?: boolean;
  email?: string;
  message?: string;
}

const OTP_LOADING_MIN_MS = 1500;

interface OtpEmailState {
  email: string;
  loading: boolean;
  error: string;
  pending: boolean;
  loaded: boolean;
  load: () => Promise<void>;
  save: (email: string) => Promise<{ ok: boolean; message: string }>;
  set_email: (email: string) => void;
  set_error: (error: string) => void;
}

export const use_otp_email = create<OtpEmailState>((set, get) => ({
  email: "",
  loading: true,
  error: "",
  pending: false,
  loaded: false,
  load: async () => {
    if (get().pending || get().loaded) return;
    set({ pending: true });
    const started_at = Date.now();

    try {
      const response = await fetch("/admin/api/otp/email", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to load OTP email.");
      const data = (await response.json()) as OtpEmailResponse;
      if (data?.ok !== true) {
        set({ error: data?.message || "Failed to load OTP email." });
      } else {
        set({ email: data.email || "", error: "" });
      }
    } catch {
      set({ error: "Failed to load OTP email." });
    } finally {
      const remaining = Math.max(0, OTP_LOADING_MIN_MS - (Date.now() - started_at));
      setTimeout(() => {
        set({ loading: false, loaded: true, pending: false });
      }, remaining);
    }
  },
  save: async (email) => {
    try {
      const response = await fetch("/admin/api/otp/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => null)) as OtpEmailResponse | null;

      if (!response.ok || data?.ok !== true) {
        const message = data?.message || "Failed to save OTP email.";
        set({ error: message });
        return { ok: false, message };
      }

      set({ email, error: "" });
      return { ok: true, message: "OTP email updated successfully." };
    } catch {
      const message = "Something went wrong while saving OTP email.";
      set({ error: message });
      return { ok: false, message };
    }
  },
  set_email: (email) => set({ email }),
  set_error: (error) => set({ error }),
}));

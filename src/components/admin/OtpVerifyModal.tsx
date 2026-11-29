"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type StatusType = "info" | "success" | "danger" | "warning";

type OtpApiError = Error & { retry_after_seconds?: number; status?: number };

type JQueryLike = (element: HTMLElement) => { modal: (options: Record<string, unknown>) => void };

function read_jquery(): JQueryLike | null {
  const candidate = (window as unknown as { jQuery?: JQueryLike }).jQuery;
  return typeof candidate === "function" ? candidate : null;
}

function notify(message: string, type: string): void {
  const fn = (window as unknown as { notify?: (text: string, kind: string) => void }).notify;
  if (typeof fn === "function") {
    fn(message, type);
  }
}

async function read_json(response: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function api_error(payload: Record<string, unknown> | null, fallback: string): OtpApiError {
  const error = new Error(String(payload?.message ?? fallback)) as OtpApiError;
  error.retry_after_seconds = Number(payload?.retry_after_seconds ?? 0) || undefined;
  return error;
}

export function OtpVerifyModal({
  show,
  otp_length,
}: {
  show: boolean;
  otp_length: number;
}) {
  const modal_ref = useRef<HTMLDivElement>(null);
  const input_ref = useRef<HTMLInputElement>(null);
  const [status, set_status] = useState<{ message: string; type: StatusType }>({
    message: "Loading OTP flow...",
    type: "info",
  });
  const [email_hint, set_email_hint] = useState("OTP will be sent to the authorized email");
  const [saved_email, set_saved_email] = useState("");
  const [code, set_code] = useState("");
  const [code_enabled, set_code_enabled] = useState(false);
  const [sending, set_sending] = useState(false);
  const [verifying, set_verifying] = useState(false);
  const [completed, set_completed] = useState(false);
  const [cooldown_until, set_cooldown_until] = useState(0);
  const [cooldown_message, set_cooldown_message] = useState("");
  const [remaining, set_remaining] = useState(0);

  const in_cooldown = remaining > 0;

  const open_modal = useCallback(() => {
    const element = modal_ref.current;
    if (!element) {
      return;
    }
    let attempts = 0;
    const attempt = () => {
      const jquery = read_jquery();
      if (jquery) {
        jquery(element).modal({ backdrop: "static", keyboard: false });
        return;
      }
      attempts += 1;
      if (attempts >= 40) {
        element.classList.add("show");
        element.style.display = "block";
        element.removeAttribute("aria-hidden");
        document.body.classList.add("modal-open");
        return;
      }
      setTimeout(attempt, 100);
    };
    attempt();
  }, []);

  useEffect(() => {
    if (!show) {
      return;
    }
    open_modal();
  }, [open_modal, show]);

  useEffect(() => {
    if (!show) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      set_status({ message: "Loading saved OTP email...", type: "info" });
      try {
        const response = await fetch("/admin/api/otp/email", { method: "GET" });
        const payload = await read_json(response);
        if (cancelled) {
          return;
        }
        if (!response.ok || payload?.ok !== true) {
          set_status({
            message: String(payload?.message ?? "Failed to load OTP email."),
            type: "danger",
          });
          set_email_hint("—");
          return;
        }
        const email = String(payload.email ?? "").trim();
        set_saved_email(email);
        set_email_hint("OTP will be sent to the authorized email");
        const retry_after = Number(payload.retry_after_seconds ?? 0);
        if (retry_after > 0) {
          set_cooldown_until(Date.now() + retry_after * 1000);
          set_cooldown_message(
            String(payload.message ?? "Too many invalid attempts. Please wait and try again."),
          );
          return;
        }
        if (!email) {
          set_status({
            message: "OTP email is not set in Admin Settings.",
            type: "warning",
          });
          return;
        }
        set_status({ message: "OTP is ready. Click Send OTP.", type: "success" });
      } catch {
        if (cancelled) {
          return;
        }
        set_status({ message: "Could not load OTP email.", type: "danger" });
        set_email_hint("—");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [show]);

  useEffect(() => {
    if (!cooldown_until) {
      set_remaining(0);
      return;
    }
    const update = () => {
      const next = Math.max(0, Math.ceil((cooldown_until - Date.now()) / 1000));
      set_remaining(next);
      if (next <= 0 && !completed) {
        set_status({ message: "Cooldown ended. You can try again.", type: "info" });
        set_cooldown_message("");
      }
    };
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [completed, cooldown_until]);

  const apply_cooldown = useCallback((seconds: number, message?: string) => {
    const safe_seconds = Math.max(0, Number(seconds) || 0);
    if (safe_seconds <= 0) {
      return;
    }
    set_cooldown_until(Date.now() + safe_seconds * 1000);
    set_cooldown_message(message ?? "");
  }, []);

  const send_otp = useCallback(async () => {
    set_sending(true);
    set_status({ message: "Sending OTP...", type: "info" });
    try {
      const response = await fetch("/admin/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = await read_json(response);
      if (!response.ok || payload?.ok !== true) {
        throw api_error(payload, "Failed to send OTP.");
      }
      const message = String(payload.message ?? "OTP sent. Check your email.");
      set_status({ message, type: "success" });
      notify(message, "success");
      set_code("");
      set_code_enabled(true);
      setTimeout(() => input_ref.current?.focus(), 0);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send OTP.";
      set_status({ message, type: "danger" });
      notify(message, "error");
    } finally {
      set_sending(false);
    }
  }, []);

  const verify_otp = useCallback(async () => {
    if (completed) {
      return;
    }
    set_verifying(true);
    set_status({ message: "Verifying OTP...", type: "info" });
    try {
      const response = await fetch("/admin/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: code.trim() }),
      });
      const payload = await read_json(response);
      if (!response.ok || payload?.ok !== true) {
        throw api_error(payload, "Failed to verify OTP.");
      }
      set_completed(true);
      set_status({
        message: String(payload.message ?? "OTP verified. Redirecting..."),
        type: "success",
      });
      window.location.href = "/admin/dashboard";
    } catch (error) {
      const retry_after = Number((error as OtpApiError).retry_after_seconds ?? 0);
      const message = error instanceof Error ? error.message : "Failed to verify OTP.";
      if (retry_after > 0) {
        apply_cooldown(retry_after, message);
        notify(message, "error");
      } else {
        set_status({ message, type: "danger" });
        notify(message, "error");
      }
    } finally {
      set_verifying(false);
    }
  }, [apply_cooldown, code, completed]);

  const dismiss = useCallback(async () => {
    if (completed) {
      return;
    }
    try {
      await fetch("/admin/api/otp/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      void 0;
    }
    window.location.assign("/admin/login");
  }, [completed]);

  const cooldown_text =
    cooldown_message ||
    `Too many invalid attempts. Please wait ${remaining} seconds and try again.`;

  const status_message =
    in_cooldown && !completed ? cooldown_text : status.message;
  const status_type: StatusType = in_cooldown && !completed ? "danger" : status.type;

  const send_disabled = !saved_email || sending || in_cooldown || completed;
  const verify_disabled =
    code.trim().length < 4 || !saved_email || verifying || in_cooldown || completed;

  return (
    <div
      ref={modal_ref}
      className="modal fade otp-verify-modal"
      id="otpVerifyModal"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="otpVerifyModalLabel"
      aria-hidden="true"
      data-show-face-modal={show ? "1" : "0"}
      onClick={(event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("[data-dismiss='modal']")) {
          void dismiss();
        }
      }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div className="modal-content otp-verify-modal__content" style={{ borderRadius: "0.5rem" }}>
          <div className="modal-header otp-verify-modal__header">
            <div className="d-flex align-items-center gap-2">
              <div className="otp-verify-modal__badge" aria-hidden="true">
                <i className="fas fa-envelope" />
              </div>
              <h5 className="modal-title m-0" id="otpVerifyModalLabel">
                Email OTP Verification
              </h5>
            </div>
            <button
              type="button"
              className="close otp-verify-modal__close"
              data-dismiss="modal"
              aria-label="Close"
            >
              <span aria-hidden="true">&times;</span>
            </button>
          </div>

          <div className="modal-body otp-verify-modal__body">
            <div
              id="otpModalStatus"
              className={`alert alert-${status_type} mb-3 otp-verify-modal__status`}
              role="alert"
            >
              {status_message}
            </div>

            <div className="otp-verify-modal__callout mb-3">
              <div className="otp-verify-modal__callout-title">Authorized Email</div>
              <div id="otpSavedEmail" className="otp-verify-modal__callout-value">
                {email_hint}
              </div>
            </div>

            <div className="row g-3">
              <div className="col-12">
                <div className="d-grid gap-2">
                  <button
                    id="sendOtpBtn"
                    type="button"
                    className="btn otp-verify-modal__btn otp-verify-modal__btn--send btn-outline-primary btn-lg"
                    disabled={send_disabled}
                    onClick={() => {
                      void send_otp();
                    }}
                  >
                    <i className="fas fa-paper-plane mr-2" />
                    Send OTP
                  </button>
                </div>
              </div>

              <div className="col-12">
                <label htmlFor="otpCodeInput" className="form-label font-weight-bold">
                  OTP code
                </label>
                <input
                  ref={input_ref}
                  id="otpCodeInput"
                  type="text"
                  inputMode="numeric"
                  className="form-control otp-verify-modal__input"
                  placeholder={`${otp_length}-digit code`}
                  disabled={!code_enabled || in_cooldown || completed}
                  value={code}
                  onChange={(event) => set_code(event.target.value)}
                />
              </div>

              <div className="col-12">
                <div className="d-grid gap-2">
                  <button
                    id="verifyOtpBtn"
                    type="button"
                    className="btn otp-verify-modal__btn otp-verify-modal__btn--verify btn-success btn-lg"
                    disabled={verify_disabled}
                    onClick={() => {
                      void verify_otp();
                    }}
                  >
                    <i className="fas fa-check-circle mr-2" />
                    Verify OTP
                  </button>
                </div>
                <div className="mt-2 text-muted">
                  OTP expires quickly. Please make sure you can access the email inbox.
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer otp-verify-modal__footer">
            <button
              type="button"
              className="btn btn-outline-secondary"
              data-dismiss="modal"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { AuthRepository } from "@/Repositories/AuthRepository";
import type { IAuthRepository } from "@/Repositories/Interfaces/IAuthRepository";

export type OtpVerifyResult = {
  ok: boolean;
  reason: "ok" | "invalid" | "expired" | "cooldown";
  message: string;
  attempts_remaining: number | null;
  retry_after_seconds: number | null;
};

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

function envInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}

export class OtpService {
  static readonly _FIELD_ATTEMPTS = "admin_otp_attempts";
  static readonly _FIELD_COOLDOWN_UNTIL = "admin_otp_cooldown_until";
  static readonly _FIELD_CODE = "admin_otp_code";
  static readonly _FIELD_EXPIRES_AT = "admin_otp_expires_at";

  readonly repository: IAuthRepository | null;
  readonly otp_ttl_seconds: number;
  readonly otp_length: number;
  readonly smtp_host: string;
  readonly smtp_port: number;
  readonly smtp_username: string;
  readonly smtp_password: string;
  readonly smtp_from: string;
  readonly smtp_from_name: string;
  readonly smtp_use_tls: boolean;
  readonly smtp_use_ssl: boolean;
  readonly otp_cooldown_seconds: number;
  readonly otp_max_attempts: number;

  constructor(repository: IAuthRepository | null = null) {
    this.repository = repository;
    this.otp_ttl_seconds = envInt("ADMIN_OTP_TTL_SECONDS", 300);
    this.otp_length = envInt("ADMIN_OTP_LENGTH", 6);
    this.smtp_host = process.env.SMTP_HOST ?? "";
    this.smtp_port = envInt("SMTP_PORT", 587);
    this.smtp_username = process.env.SMTP_USERNAME ?? "";
    this.smtp_password = process.env.SMTP_PASSWORD ?? "";
    this.smtp_from = process.env.SMTP_FROM ?? this.smtp_username;
    this.smtp_from_name = (process.env.SMTP_FROM_NAME ?? "").trim();
    this.smtp_use_tls = envBool("SMTP_USE_TLS", true);
    this.smtp_use_ssl = envBool("SMTP_USE_SSL", false);
    this.otp_cooldown_seconds = envInt("ADMIN_OTP_COOLDOWN_SECONDS", 60);
    this.otp_max_attempts = envInt("ADMIN_OTP_MAX_ATTEMPTS", 5);
  }

  _now(): number {
    return Date.now() / 1000;
  }

  _generate_otp(): string {
    const upper = 10 ** this.otp_length;
    const otp = crypto.randomInt(0, upper);
    return String(otp).padStart(this.otp_length, "0");
  }

  _auth_repo(): IAuthRepository {
    return this.repository ?? new AuthRepository();
  }

  async _get_user_otp_state(user_id: string): Promise<[number, number]> {
    const user_doc = (await this._auth_repo().find_by_id(String(user_id))) ?? {};
    const attempts_raw = user_doc[OtpService._FIELD_ATTEMPTS] ?? 0;
    const cooldown_until_raw = user_doc[OtpService._FIELD_COOLDOWN_UNTIL] ?? 0;

    const attempts_int = Number.parseInt(String(attempts_raw), 10);
    const cooldown_until = Number.parseFloat(String(cooldown_until_raw));

    return [
      Number.isNaN(attempts_int) ? 0 : attempts_int,
      Number.isNaN(cooldown_until) ? 0 : cooldown_until,
    ];
  }

  async _set_user_otp_state(user_id: string, attempts: number, cooldown_until: number): Promise<void> {
    await this._auth_repo().update_user(String(user_id), {
      [OtpService._FIELD_ATTEMPTS]: Math.trunc(attempts),
      [OtpService._FIELD_COOLDOWN_UNTIL]: cooldown_until,
    });
  }

  async _get_stored_otp(user_id: string): Promise<[string, number]> {
    const user_doc = (await this._auth_repo().find_by_id(String(user_id))) ?? {};
    const code_text = String(user_doc[OtpService._FIELD_CODE] ?? "").trim();
    const expires_at = Number.parseFloat(String(user_doc[OtpService._FIELD_EXPIRES_AT] ?? 0));
    return [code_text, Number.isNaN(expires_at) ? 0 : expires_at];
  }

  async _store_otp(user_id: string, otp: string): Promise<void> {
    await this._auth_repo().update_user(String(user_id), {
      [OtpService._FIELD_CODE]: String(otp),
      [OtpService._FIELD_EXPIRES_AT]: this._now() + this.otp_ttl_seconds,
    });
  }

  async _clear_stored_otp(user_id: string): Promise<void> {
    await this._auth_repo().update_user(String(user_id), {
      [OtpService._FIELD_CODE]: "",
      [OtpService._FIELD_EXPIRES_AT]: 0,
    });
  }

  async get_user_email(user_id: string): Promise<string> {
    return this._auth_repo().get_user_email(String(user_id));
  }

  async update_user_email(user_id: string, email: string): Promise<unknown> {
    return this._auth_repo().update_user(String(user_id), { email });
  }

  async get_cooldown_remaining_seconds(user_id: string): Promise<number> {
    const [, cooldown_until] = await this._get_user_otp_state(user_id);
    const now = this._now();
    if (cooldown_until > now) {
      return Math.max(0, Math.round(cooldown_until - now));
    }
    return 0;
  }

  async send_otp(user_id: string, email: string): Promise<string> {
    if (!user_id) {
      throw new Error("Missing user_id");
    }
    const trimmed_email = (email ?? "").trim();
    if (!trimmed_email) {
      throw new Error("Missing email");
    }

    if (!(this.smtp_host && this.smtp_username && this.smtp_password && this.smtp_from)) {
      throw new Error(
        "SMTP is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM.",
      );
    }

    await this._auth_repo().update_user(user_id, { email: trimmed_email });

    const otp = this._generate_otp();
    await this._store_otp(user_id, otp);
    await this._set_user_otp_state(user_id, 0, 0);

    const subject = "Your JPA-Admin verification code";
    const body =
      `Your one-time verification code is: ${otp}\n\n` +
      `This code will expire in ${Math.floor(this.otp_ttl_seconds / 60)} minute(s).\n` +
      `If you did not request this, you can ignore this email.`;

    await this._send_email_smtp(trimmed_email, subject, body);
    return "OTP sent to your email.";
  }

  async verify_otp(user_id: string, otp: string): Promise<OtpVerifyResult> {
    if (!user_id) {
      return {
        ok: false,
        reason: "invalid",
        message: "Not authenticated.",
        attempts_remaining: null,
        retry_after_seconds: null,
      };
    }

    const code = (otp ?? "").trim();
    if (!code) {
      return {
        ok: false,
        reason: "invalid",
        message: "Missing OTP.",
        attempts_remaining: null,
        retry_after_seconds: null,
      };
    }

    const [attempts, cooldown_until] = await this._get_user_otp_state(user_id);
    const now = this._now();

    if (cooldown_until > now) {
      const retry_after = Math.max(0, Math.round(cooldown_until - now));
      return {
        ok: false,
        reason: "cooldown",
        message: `Too many invalid attempts. Please wait ${retry_after} seconds and try again.`,
        attempts_remaining: 0,
        retry_after_seconds: retry_after,
      };
    }

    const [expected, expires_at] = await this._get_stored_otp(user_id);

    if (!expected || expires_at <= now) {
      await this._clear_stored_otp(user_id);
      return this._handle_invalid_attempt(user_id, attempts, true);
    }

    if (String(expected) !== code) {
      return this._handle_invalid_attempt(user_id, attempts, false);
    }

    await this._clear_stored_otp(user_id);
    await this._set_user_otp_state(user_id, 0, 0);

    return {
      ok: true,
      reason: "ok",
      message: "OTP verified",
      attempts_remaining: null,
      retry_after_seconds: null,
    };
  }

  async _handle_invalid_attempt(
    user_id: string,
    attempts: number,
    expired: boolean,
  ): Promise<OtpVerifyResult> {
    const next_attempts = attempts + 1;
    const attempts_remaining = Math.max(0, this.otp_max_attempts - next_attempts);
    const now = this._now();

    if (next_attempts >= this.otp_max_attempts) {
      const cooldown_until_new = now + this.otp_cooldown_seconds;
      await this._set_user_otp_state(user_id, 0, cooldown_until_new);

      return {
        ok: false,
        reason: "invalid",
        message: `Too many invalid attempts. Please wait ${this.otp_cooldown_seconds} seconds and try again.`,
        attempts_remaining: 0,
        retry_after_seconds: this.otp_cooldown_seconds,
      };
    }

    await this._set_user_otp_state(user_id, next_attempts, 0);

    if (expired) {
      return {
        ok: false,
        reason: "expired",
        message: "OTP expired. Please request a new code.",
        attempts_remaining,
        retry_after_seconds: null,
      };
    }

    return {
      ok: false,
      reason: "invalid",
      message: `Incorrect code. Attempts remaining: ${attempts_remaining}.`,
      attempts_remaining,
      retry_after_seconds: null,
    };
  }

  async _send_email_smtp(to_email: string, subject: string, body: string): Promise<void> {
    const transporter = nodemailer.createTransport({
      host: this.smtp_host,
      port: this.smtp_port,
      secure: this.smtp_use_ssl,
      requireTLS: !this.smtp_use_ssl && this.smtp_use_tls,
      auth: {
        user: this.smtp_username,
        pass: this.smtp_password,
      },
      connectionTimeout: 15000,
    });

    await transporter.sendMail({
      from: this.smtp_from_name
        ? `${this.smtp_from_name} <${this.smtp_from}>`
        : this.smtp_from,
      to: to_email,
      subject,
      text: body,
    });
  }
}

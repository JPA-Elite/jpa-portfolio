import { createHash, timingSafeEqual } from "node:crypto";
import { randomBytes } from "node:crypto";
import { cache } from "@/lib/cache";
import { get_request_ip } from "@/security/ddos_guard";
import type { SessionStore } from "@/security/session";
import { envBool, envInt } from "@/core/configurations";

export type AdminLoginGateResult = {
  allowed: boolean;
  message: string;
  retry_after_seconds: number;
};

function gate_result(
  allowed: boolean,
  message: string = "",
  retry_after_seconds: number = 0,
): AdminLoginGateResult {
  return { allowed, message, retry_after_seconds };
}

function _hash_key(value: string): string {
  return createHash("sha256").update(value, "utf-8").digest("hex").slice(0, 24);
}

function _now_seconds(): number {
  return Math.floor(Date.now() / 1000);
}

function _cache_get_int(key: string): number {
  const parsed = Number.parseInt(String(cache.get(key) ?? 0), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function _cache_set_int(key: string, value: number, timeout: number): void {
  cache.set(key, Math.trunc(value), Math.max(1, timeout));
}

function _cache_get_lock_seconds(key: string): number {
  const expires_at = _cache_get_int(key);
  if (!expires_at) {
    return 0;
  }
  return Math.max(0, expires_at - _now_seconds());
}

function _set_lock(key: string, seconds: number): void {
  const bounded = Math.max(1, seconds);
  const expires_at = _now_seconds() + bounded;
  cache.set(key, expires_at, bounded + 5);
}

export class AdminLoginSecurity {
  static readonly SESSION_NONCE_KEY = "_admin_login_nonce";
  static readonly SESSION_ISSUED_AT_KEY = "_admin_login_form_issued_at";
  static readonly NONCE_FIELD = "_admin_login_nonce";
  static readonly HONEYPOT_FIELD = "company_website";

  readonly enabled: boolean;
  readonly min_form_age_seconds: number;
  readonly max_form_age_seconds: number;
  readonly window_seconds: number;
  readonly max_failures_per_ip: number;
  readonly max_failures_per_username: number;
  readonly max_failures_per_ip_username: number;
  readonly cooldown_base_seconds: number;
  readonly cooldown_max_seconds: number;
  readonly lock_seconds_ip: number;
  readonly lock_seconds_username: number;
  readonly lock_seconds_ip_username: number;

  private readonly _ip: string;

  constructor(ip_address: string = "0.0.0.0") {
    this.enabled = envBool("ADMIN_LOGIN_GUARD_ENABLED", true);
    this.min_form_age_seconds = envInt("ADMIN_LOGIN_MIN_FORM_AGE_SECONDS", 1);
    this.max_form_age_seconds = envInt("ADMIN_LOGIN_MAX_FORM_AGE_SECONDS", 1800);
    this.window_seconds = envInt("ADMIN_LOGIN_FAIL_WINDOW_SECONDS", 900);
    this.max_failures_per_ip = envInt("ADMIN_LOGIN_MAX_FAILURES_PER_IP", 8);
    this.max_failures_per_username = envInt("ADMIN_LOGIN_MAX_FAILURES_PER_USERNAME", 10);
    this.max_failures_per_ip_username = envInt("ADMIN_LOGIN_MAX_FAILURES_PER_IP_USERNAME", 5);
    this.cooldown_base_seconds = envInt("ADMIN_LOGIN_COOLDOWN_BASE_SECONDS", 2);
    this.cooldown_max_seconds = envInt("ADMIN_LOGIN_COOLDOWN_MAX_SECONDS", 60);
    this.lock_seconds_ip = envInt("ADMIN_LOGIN_LOCK_SECONDS_IP", 1800);
    this.lock_seconds_username = envInt("ADMIN_LOGIN_LOCK_SECONDS_USERNAME", 3600);
    this.lock_seconds_ip_username = envInt("ADMIN_LOGIN_LOCK_SECONDS_IP_USERNAME", 3600);
    this._ip = ip_address;
  }

  static from_request(headers: Record<string, string>, remote_addr: string | null = null): AdminLoginSecurity {
    return new AdminLoginSecurity(get_request_ip(headers, remote_addr));
  }

  _username_key(username: string): string {
    return _hash_key((username || "").trim().toLowerCase() || "unknown");
  }

  _ip_key(): string {
    return _hash_key(this._ip);
  }

  _ip_user_key(username: string): string {
    return _hash_key(`${this._ip}|${(username || "").trim().toLowerCase()}`);
  }

  _counter_key(scope: string, identity_key: string): string {
    return `admin_login:fail:${scope}:${identity_key}`;
  }

  _lock_key(scope: string, identity_key: string): string {
    return `admin_login:lock:${scope}:${identity_key}`;
  }

  _cooldown_key(identity_key: string): string {
    return `admin_login:cooldown:${identity_key}`;
  }

  issue_form_challenge(session: SessionStore): Record<string, string> {
    const nonce = randomBytes(18).toString("base64url");
    const issued_at = _now_seconds();
    session.set(AdminLoginSecurity.SESSION_NONCE_KEY, nonce);
    session.set(AdminLoginSecurity.SESSION_ISSUED_AT_KEY, issued_at);
    return {
      admin_login_nonce: nonce,
      admin_login_honeypot_field: AdminLoginSecurity.HONEYPOT_FIELD,
    };
  }

  validate_form_submission(form: Record<string, string>, session: SessionStore): AdminLoginGateResult {
    if (!this.enabled) {
      return gate_result(true);
    }

    const honeypot_value = String(form[AdminLoginSecurity.HONEYPOT_FIELD] ?? "").trim();
    if (honeypot_value) {
      return gate_result(false, "Invalid login request.");
    }

    const provided_nonce = form[AdminLoginSecurity.NONCE_FIELD] ?? "";
    const expected_nonce = String(session.get(AdminLoginSecurity.SESSION_NONCE_KEY, "") ?? "");
    const issued_at = session.get(AdminLoginSecurity.SESSION_ISSUED_AT_KEY);
    session.pop(AdminLoginSecurity.SESSION_NONCE_KEY, null);
    session.pop(AdminLoginSecurity.SESSION_ISSUED_AT_KEY, null);

    if (!provided_nonce || !expected_nonce) {
      return gate_result(false, "Login form expired. Please try again.");
    }

    const provided = Buffer.from(String(provided_nonce));
    const expected = Buffer.from(String(expected_nonce));
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return gate_result(false, "Invalid login request.");
    }

    const issued_at_int = Number.parseInt(String(issued_at), 10);
    const issued_at_value = Number.isNaN(issued_at_int) ? 0 : issued_at_int;

    const age_seconds = _now_seconds() - issued_at_value;
    if (age_seconds < this.min_form_age_seconds) {
      return gate_result(false, "Please wait a moment before submitting.");
    }

    if (age_seconds > this.max_form_age_seconds) {
      return gate_result(false, "Login form expired. Please try again.");
    }

    return gate_result(true);
  }

  check_before_auth(username: string): AdminLoginGateResult {
    if (!this.enabled) {
      return gate_result(true);
    }

    const username_key = this._username_key(username);
    const ip_key = this._ip_key();
    const ip_user_key = this._ip_user_key(username);

    const lock_checks = [
      this._lock_key("ip_user", ip_user_key),
      this._lock_key("ip", ip_key),
      this._lock_key("username", username_key),
      this._cooldown_key(ip_user_key),
    ];

    let max_retry = 0;
    for (const key of lock_checks) {
      const retry_after = _cache_get_lock_seconds(key);
      if (retry_after > 0) {
        max_retry = Math.max(max_retry, retry_after);
      }
    }

    if (max_retry > 0) {
      return gate_result(
        false,
        `Too many login attempts. Try again in ${max_retry} second(s).`,
        max_retry,
      );
    }

    return gate_result(true);
  }

  record_failure(username: string): void {
    if (!this.enabled) {
      return;
    }

    const username_key = this._username_key(username);
    const ip_key = this._ip_key();
    const ip_user_key = this._ip_user_key(username);
    const ip_count = this._increment_counter("ip", ip_key);
    const user_count = this._increment_counter("username", username_key);
    const ip_user_count = this._increment_counter("ip_user", ip_user_key);

    const cooldown_delay = Math.min(
      this.cooldown_max_seconds,
      Math.max(0, this.cooldown_base_seconds * 2 ** Math.max(0, ip_user_count - 1)),
    );
    if (cooldown_delay > 0) {
      _set_lock(this._cooldown_key(ip_user_key), cooldown_delay);
    }

    if (ip_count >= this.max_failures_per_ip) {
      _set_lock(this._lock_key("ip", ip_key), this.lock_seconds_ip);
    }

    if (user_count >= this.max_failures_per_username) {
      _set_lock(this._lock_key("username", username_key), this.lock_seconds_username);
    }

    if (ip_user_count >= this.max_failures_per_ip_username) {
      _set_lock(this._lock_key("ip_user", ip_user_key), this.lock_seconds_ip_username);
    }
  }

  record_success(username: string): void {
    if (!this.enabled) {
      return;
    }

    const username_key = this._username_key(username);
    const ip_key = this._ip_key();
    const ip_user_key = this._ip_user_key(username);

    for (const key of [
      this._counter_key("ip_user", ip_user_key),
      this._cooldown_key(ip_user_key),
      this._lock_key("ip_user", ip_user_key),
    ]) {
      cache.delete(key);
    }

    this._decay_counter(this._counter_key("ip", ip_key));
    this._decay_counter(this._counter_key("username", username_key));
  }

  _increment_counter(scope: string, identity_key: string): number {
    const cache_key = this._counter_key(scope, identity_key);
    const current = _cache_get_int(cache_key) + 1;
    _cache_set_int(cache_key, current, this.window_seconds);
    return current;
  }

  _decay_counter(cache_key: string): void {
    const current = _cache_get_int(cache_key);
    if (current <= 1) {
      cache.delete(cache_key);
      return;
    }
    _cache_set_int(cache_key, Math.max(0, Math.floor(current / 2)), this.window_seconds);
  }
}

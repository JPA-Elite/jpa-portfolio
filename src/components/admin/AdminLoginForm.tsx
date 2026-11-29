"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

type LoginErrors = { username?: string; password?: string };

export function AdminLoginForm({
  action,
  nonce,
  errors,
  hcaptcha_enabled,
  hcaptcha_site_key,
}: {
  action: (formData: FormData) => void | Promise<void>;
  nonce: string;
  errors: LoginErrors;
  hcaptcha_enabled: boolean;
  hcaptcha_site_key: string;
}) {
  const username_ref = useRef<HTMLInputElement>(null);
  const password_ref = useRef<HTMLInputElement>(null);
  const [client_errors, set_client_errors] = useState<LoginErrors>({});
  const [submitting, set_submitting] = useState(false);

  const username_error = client_errors.username ?? errors.username;
  const password_error = client_errors.password ?? errors.password;

  const clear_error = (field: keyof LoginErrors) => {
    set_client_errors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const username = username_ref.current?.value.trim() ?? "";
    const password = password_ref.current?.value ?? "";
    const next_errors: LoginErrors = {};
    if (!username) {
      next_errors.username = "Username is required.";
    }
    if (!password) {
      next_errors.password = "Password is required.";
    }
    if (next_errors.username || next_errors.password) {
      event.preventDefault();
      set_client_errors(next_errors);
      return;
    }
    set_submitting(true);
  };

  return (
    <form action={action} onSubmit={submit}>
      <input type="hidden" name="_admin_login_nonce" value={nonce} />
      <div
        style={{
          position: "absolute",
          left: "-9999px",
          width: "1px",
          height: "1px",
          overflow: "hidden",
        }}
        aria-hidden="true"
      >
        <label htmlFor="company_website">Company website</label>
        <input
          type="text"
          id="company_website"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="input-group mb-3">
        <input
          ref={username_ref}
          type="text"
          name="username"
          className={`form-control${username_error ? " is-invalid" : ""}`}
          placeholder="Username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          onChange={() => clear_error("username")}
        />
        <div className="input-group-append">
          <div className="input-group-text">
            <span className="fas fa-user" />
          </div>
        </div>
        {username_error ? (
          client_errors.username ? (
            <div className="invalid-feedback-custom">{username_error}</div>
          ) : (
            <div className="invalid-feedback d-block">{username_error}</div>
          )
        ) : null}
      </div>

      <div className="input-group mb-3">
        <input
          ref={password_ref}
          type="password"
          name="password"
          className={`form-control${password_error ? " is-invalid" : ""}`}
          placeholder="Password"
          autoComplete="current-password"
          onChange={() => clear_error("password")}
        />
        <div className="input-group-append">
          <div className="input-group-text">
            <span className="fas fa-lock" />
          </div>
        </div>
        {password_error ? (
          client_errors.password ? (
            <div className="invalid-feedback-custom">{password_error}</div>
          ) : (
            <div className="invalid-feedback d-block">{password_error}</div>
          )
        ) : null}
      </div>

      {hcaptcha_enabled ? (
        <div className="form-group">
          <div className="captcha-wrapper">
            <div
              className="h-captcha"
              data-sitekey={hcaptcha_site_key}
              suppressHydrationWarning
            />
          </div>
        </div>
      ) : null}

      <div className="row">
        <div className="col-8">
          <div className="icheck-primary">
            <input type="checkbox" id="remember" name="remember" />
            <label htmlFor="remember">Remember Me</label>
          </div>
        </div>
        <div className="col-4">
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? <span className="spinner-border spinner-border-sm" /> : "Sign In"}
          </button>
        </div>
      </div>

      <div className="row mt-2">
        <div className="col-12">
          <a href="/portfolio" className="btn btn-secondary btn-block">
            <i className="fas fa-arrow-left mr-1" /> Back
          </a>
        </div>
      </div>
    </form>
  );
}

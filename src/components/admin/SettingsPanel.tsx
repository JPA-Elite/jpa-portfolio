"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useAdminAvatar } from "@/components/admin/AdminAvatarContext";

interface FormErrors {
  username?: string;
  password?: string;
  confirmPassword?: string;
  profileImage?: string;
}

interface ProfileUpdateResponse {
  message?: string;
  profile_image?: string;
}

interface OtpEmailResponse {
  ok?: boolean;
  email?: string;
  message?: string;
}

interface AdminSessionItem {
  jti: string;
  username: string;
  ip: string;
  user_agent: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  current: boolean;
}

interface SessionsResponse {
  ok?: boolean;
  message?: string;
  sessions?: AdminSessionItem[];
  current?: boolean;
}

function format_session_time(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}

function shorten_user_agent(value: string): string {
  if (!value) return "Unknown device";
  return value.length > 80 ? `${value.slice(0, 77)}...` : value;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
  }
}

const OTP_LOADING_MIN_MS = 1500;

function isValidEmail(value: string): boolean {
  if (!value) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SettingsPanel({
  initialUsername,
  initialAvatar,
  initialUserId,
}: {
  initialUsername: string;
  initialAvatar: string;
  initialUserId: string;
}) {
  const { setAvatar } = useAdminAvatar();
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const profileImageRef = useRef<HTMLInputElement>(null);
  const otpEmailRef = useRef<HTMLInputElement>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [previewSrc, setPreviewSrc] = useState(initialAvatar);
  const [saving, setSaving] = useState(false);

  const userId = initialUserId || "";

  const [otpLoading, setOtpLoading] = useState(true);
  const [otpSaving, setOtpSaving] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpStatus, setOtpStatus] = useState<{ message: string; type: string } | null>(null);

  const [sessions, setSessions] = useState<AdminSessionItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [revokingJti, setRevokingJti] = useState("");

  useEffect(() => {
    let cancelled = false;
    const startedAt = Date.now();

    fetch("/admin/api/otp/email", {
      credentials: "include",
    })
      .then((response) => {
        if (!response.ok) throw new Error("Failed to load OTP email.");
        return response.json() as Promise<OtpEmailResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.ok !== true) {
          setOtpError(data?.message || "Failed to load OTP email.");
          return;
        }
        setOtpError("");
        if (otpEmailRef.current) otpEmailRef.current.value = data.email || "";
      })
      .catch(() => {
        if (!cancelled) setOtpError("Failed to load OTP email.");
      })
      .finally(() => {
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, OTP_LOADING_MIN_MS - elapsed);
        setTimeout(() => {
          if (!cancelled) setOtpLoading(false);
        }, remaining);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const response = await fetch("/admin/api/sessions", {
        credentials: "include",
      });
      const payload = (await response.json().catch(() => null)) as SessionsResponse | null;
      if (response.ok && payload?.ok === true) {
        setSessions(payload.sessions ?? []);
      }
    } catch {
      setSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const revokeSession = useCallback(
    async (session: AdminSessionItem) => {
      setRevokingJti(session.jti);
      try {
        const response = await fetch(`/admin/api/delete-session/${encodeURIComponent(session.jti)}`, {
          method: "DELETE",
          credentials: "include",
        });
        const payload = (await response.json().catch(() => null)) as SessionsResponse | null;

        if (!response.ok || payload?.ok !== true) {
          window.notify(payload?.message || "Failed to revoke session.", "error");
          return;
        }

        window.notify("Session revoked.", "success");
        if (payload?.current) {
          window.location.assign("/admin/login");
          return;
        }
        setSessions((current) => current.filter((item) => item.jti !== session.jti));
      } catch {
        window.notify("Something went wrong while revoking the session.", "error");
      } finally {
        setRevokingJti("");
      }
    },
    [],
  );

  const handleImageChange = useCallback(() => {
    const file = profileImageRef.current?.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === "string") setPreviewSrc(result);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleProfileSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const username = usernameRef.current?.value.trim() ?? "";
    const password = passwordRef.current?.value.trim() ?? "";
    const confirmPassword = confirmPasswordRef.current?.value.trim() ?? "";
    const profileImageFile = profileImageRef.current?.files?.[0];

    const nextErrors: FormErrors = {};
    if (!username) {
      nextErrors.username = "Username is required.";
    } else if (username.length < 5) {
      nextErrors.username = "Username must be at least 5 characters.";
    }
    if (password && password.length < 5) {
      nextErrors.password = "Password must be at least 5 characters.";
    }
    if (password && confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    } else if (!password && confirmPassword) {
      nextErrors.confirmPassword = "Enter password first.";
    }
    if (profileImageFile && !profileImageFile.type.startsWith("image/")) {
      nextErrors.profileImage = "Please upload a valid image file.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    const data = new FormData();
    data.append("username", username);
    if (password) data.append("password", password);
    if (profileImageFile) data.append("profile_image_file", profileImageFile);
    if (userId) data.append("user_id", userId);

    let keepLoading = false;
    try {
      const response = await fetch("/admin/api/update-profile", {
        method: "POST",
        credentials: "include",
        body: data,
      });
      const payload = (await response.json().catch(() => null)) as ProfileUpdateResponse | null;

      if (response.ok) {
        window.notify(payload?.message || "Updated.", "success");
        if (payload?.profile_image) {
          setPreviewSrc(payload.profile_image);
          setAvatar(payload.profile_image);
          window.dispatchEvent(new CustomEvent("admin:profile-image-updated", {
            detail: { profile_image: payload.profile_image },
          }));
        }
        if (profileImageRef.current) profileImageRef.current.value = "";
        keepLoading = false;
        // Reload after save so navbar avatar + session reflect updated image
        setSaving(false);
        window.location.reload();
      } else {
        window.notify(payload?.message || "Update failed.", "error");
      }
    } catch (error) {
      window.notify("Something went wrong.", "error");
      console.error(error);
    } finally {
      if (!keepLoading) setSaving(false);
    }
  }, []);

  const saveOtpEmail = useCallback(async () => {
    const email = (otpEmailRef.current?.value || "").trim();
    setOtpError("");
    setOtpStatus(null);

    if (!isValidEmail(email)) {
      setOtpError("Please enter a valid email address.");
      setOtpStatus({ message: "Invalid email.", type: "danger" });
      return;
    }

    setOtpSaving(true);
    try {
      const response = await fetch("/admin/api/otp/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as OtpEmailResponse | null;

      if (!response.ok || payload?.ok !== true) {
        const message = payload?.message || "Failed to save OTP email.";
        setOtpError(message);
        window.notify(message, "error");
        return;
      }

      setOtpError("");
      setOtpStatus(null);
      window.notify("OTP email updated successfully.", "success");
    } catch {
      const message = "Something went wrong while saving OTP email.";
      setOtpError(message);
      window.notify(message, "error");
    } finally {
      setOtpSaving(false);
    }
  }, []);

  return (
    <div className="app-content">
      <div className="container-fluid">
        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="bi bi-person-circle me-2" />
                  Profile Settings
                </h3>
              </div>
              <div className="card-body">
                <form id="profileForm" onSubmit={handleProfileSubmit}>
                  <div className="row g-3 align-items-start">
                    <div className="col-lg-4 col-md-5">
                      <label htmlFor="profileImage" className="form-label">
                        Profile Image
                      </label>
                      <div className="d-flex flex-column align-items-start gap-2">
                        <img
                          id="profileImagePreview"
                          src={previewSrc}
                          alt="Admin profile image"
                          className="rounded-circle border"
                          style={{ width: "96px", height: "96px", objectFit: "cover" }}
                        />
                        <input
                          ref={profileImageRef}
                          type="file"
                          className="form-control"
                          id="profileImage"
                          name="profileImage"
                          accept="image/*"
                          onChange={handleImageChange}
                        />
                        <small className="text-muted">
                          Optional. Upload a new image to update avatar.
                        </small>
                      </div>
                      <small
                        id="profileImageError"
                        className={errors.profileImage ? "text-danger" : "text-danger d-none"}
                      >
                        {errors.profileImage}
                      </small>
                    </div>

                    <div className="col-lg-8 col-md-7">
                      <div className="row g-3">
                        <div className="col-12">
                          <label htmlFor="username" className="form-label">
                            Username
                          </label>
                          <input
                            ref={usernameRef}
                            type="text"
                            className="form-control"
                            id="username"
                            name="username"
                            defaultValue={initialUsername}
                          />
                          <small
                            id="usernameError"
                            className={errors.username ? "text-danger" : "text-danger d-none"}
                          >
                            {errors.username}
                          </small>
                        </div>

                        <div className="col-md-6">
                          <label htmlFor="password" className="form-label">
                            Password
                          </label>
                          <input
                            ref={passwordRef}
                            type="password"
                            className="form-control"
                            id="password"
                            name="password"
                            placeholder="Enter new password"
                          />
                          <small
                            id="passwordError"
                            className={errors.password ? "text-danger" : "text-danger d-none"}
                          >
                            {errors.password}
                          </small>
                        </div>

                        <div className="col-md-6">
                          <label htmlFor="confirmPassword" className="form-label">
                            Confirm Password
                          </label>
                          <input
                            ref={confirmPasswordRef}
                            type="password"
                            className="form-control"
                            id="confirmPassword"
                            name="confirmPassword"
                            placeholder="Confirm new password"
                          />
                          <small
                            id="confirmPasswordError"
                            className={
                              errors.confirmPassword ? "text-danger" : "text-danger d-none"
                            }
                          >
                            {errors.confirmPassword}
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary mt-3" disabled={saving}>
                    {saving ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm"
                          role="status"
                          aria-hidden="true"
                        />{" "}
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </form>

                <div id="responseMessage" className="mt-3" />
              </div>
            </div>

            <div className="card mt-4 shadow-sm">
              <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 admin-table-toolbar">
                <h3 className="card-title mb-0">
                  <i className="bi bi-envelope me-2" />
                  OTP Email Configuration
                </h3>
                <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
                  <button
                    id="saveOtpEmailBtn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={otpLoading || otpSaving}
                    onClick={saveOtpEmail}
                  >
                    <i className="bi bi-save me-2" />
                    {otpSaving ? "Saving..." : "Save OTP Email"}
                  </button>
                </div>
              </div>

              <div className="card-body">
                <div
                  id="otpEmailSkeleton"
                  className="otp-email-skeleton"
                  style={{ display: otpLoading ? "block" : "none" }}
                >
                  <div className="skeleton-panel" aria-hidden="true">
                    <div className="skeleton-line skeleton-line--short" />
                    <div className="skeleton-line skeleton-line--full" />
                    <div className="skeleton-line skeleton-line--medium" />
                  </div>
                </div>

                <div
                  id="otpEmailContent"
                  className={otpLoading ? "d-none" : ""}
                  style={{ display: otpLoading ? "none" : "block" }}
                >
                  <div className="row g-3 align-items-end">
                    <div className="col-md-7">
                      <label htmlFor="otpEmailInput" className="form-label fw-bold">
                        Admin OTP email
                      </label>
                      <input
                        ref={otpEmailRef}
                        id="otpEmailInput"
                        type="email"
                        className="form-control"
                        placeholder="you@example.com"
                        autoComplete="email"
                      />
                      <div
                        id="otpEmailError"
                        className={otpError ? "text-danger mt-2" : "text-danger mt-2 d-none"}
                      >
                        {otpError}
                      </div>
                    </div>

                    <div className="col-md-5">
                      <div
                        id="otpEmailStatus"
                        className={otpStatus ? `alert alert-${otpStatus.type} mb-0` : "alert alert-info mb-0 d-none"}
                        role="alert"
                      >
                        {otpStatus?.message ?? ""}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 text-muted">
                    The admin login OTP will be sent to this email. Only admins can edit this
                    value.
                  </div>
                </div>
              </div>
            </div>

            <div className="card mt-4 shadow-sm">
              <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 admin-table-toolbar">
                <h3 className="card-title mb-0">
                  <i className="bi bi-shield-lock me-2" />
                  Active Sessions
                </h3>
                <button
                  id="refreshSessionsBtn"
                  type="button"
                  className="btn btn-outline-secondary btn-sm ms-auto"
                  disabled={sessionsLoading}
                  onClick={() => void loadSessions()}
                >
                  <i className="bi bi-arrow-clockwise me-2" />
                  Refresh
                </button>
              </div>

              <div className="card-body">
                <p className="text-muted">
                  Sessions created by signing in with a password. Revoke any session you do not
                  recognize.
                </p>

                <div className="table-responsive">
                  <table id="sessionsTable" className="table table-striped table-hover align-middle">
                    <thead>
                      <tr>
                        <th scope="col">Device</th>
                        <th scope="col">IP address</th>
                        <th scope="col">Signed in</th>
                        <th scope="col">Expires</th>
                        <th scope="col" className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((session) => (
                        <tr key={session.jti} className="session-row" data-jti={session.jti}>
                          <td>
                            <span className="d-inline-block text-truncate" style={{ maxWidth: "320px" }}>
                              {shorten_user_agent(session.user_agent)}
                            </span>
                            {session.current ? (
                              <span className="badge text-bg-success ms-2">This device</span>
                            ) : null}
                          </td>
                          <td>{session.ip || "-"}</td>
                          <td>{format_session_time(session.created_at)}</td>
                          <td>{format_session_time(session.expires_at)}</td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-danger btn-sm revoke-session-btn"
                              data-jti={session.jti}
                              disabled={revokingJti === session.jti}
                              onClick={() => void revokeSession(session)}
                            >
                              {revokingJti === session.jti ? "Revoking..." : "Revoke"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {sessionsLoading ? (
                  <div id="sessionsLoading" className="text-muted">
                    Loading sessions...
                  </div>
                ) : null}

                {!sessionsLoading && sessions.length === 0 ? (
                  <div id="sessionsEmpty" className="text-muted">
                    No active sessions.
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

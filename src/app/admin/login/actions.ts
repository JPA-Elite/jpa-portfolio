"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { CAPTCHA_VERIFICATION_ERROR } from "@/constants/messages";
import { auth_service } from "@/Controllers/api/services";
import { MFA_VERIFIED_SESSION_KEY } from "@/security/admin_access";
import { AdminLoginSecurity } from "@/security/admin_login";
import { get_request_ip } from "@/security/ddos_guard";
import { set_flash } from "@/security/flash";
import { verify_hcaptcha } from "@/security/hcaptcha";
import { SESSION_MAX_AGE_SECONDS } from "@/security/jwt";
import { SessionStore } from "@/security/session";
import { register_session } from "@/security/session_registry";
import { envInt } from "@/core/configurations";

const NONCE_COOKIE = "admin_login_nonce";
const ISSUED_COOKIE = "admin_login_issued_at";

function clear_nonce_cookies(cookie_store: Awaited<ReturnType<typeof cookies>>): void {
  for (const name of [NONCE_COOKIE, ISSUED_COOKIE]) {
    cookie_store.set(name, "", { path: "/admin", maxAge: 0 });
  }
}

export async function loginAction(formData: FormData): Promise<void> {
  const header_store = await headers();
  const cookie_store = await cookies();
  const header_map: Record<string, string> = {};
  header_store.forEach((value, key) => {
    header_map[key.toLowerCase()] = value;
  });

  const ip = get_request_ip(header_map);
  const security = new AdminLoginSecurity(ip);

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") !== null;
  const honeypot = String(formData.get("company_website") ?? "").trim();
  const provided_nonce = String(formData.get("_admin_login_nonce") ?? "");

  const cookie_nonce = cookie_store.get(NONCE_COOKIE)?.value ?? "";
  const issued_at = Number(cookie_store.get(ISSUED_COOKIE)?.value ?? 0);
  clear_nonce_cookies(cookie_store);

  if (!username) {
    redirect("/admin/login?error=username");
  }
  if (!password) {
    redirect("/admin/login?error=password");
  }

  const min_age = envInt("ADMIN_LOGIN_MIN_FORM_AGE_SECONDS", 1);
  const max_age = envInt("ADMIN_LOGIN_MAX_FORM_AGE_SECONDS", 1800);
  const age_seconds = Math.floor(Date.now() / 1000) - Math.floor(issued_at / 1000);
  const nonce_ok =
    !security.enabled ||
    (honeypot === "" &&
      Boolean(provided_nonce) &&
      provided_nonce === cookie_nonce &&
      age_seconds >= min_age &&
      age_seconds <= max_age);

  if (!nonce_ok) {
    security.record_failure(username);
    await set_flash("Invalid login request. Please try again.", "warning");
    redirect("/admin/login");
  }

  const gate = security.check_before_auth(username);
  if (!gate.allowed) {
    security.record_failure(username);
    await set_flash(gate.message, "danger");
    redirect("/admin/login");
  }

  const hcaptcha_token = String(
    formData.get("h-captcha-response") ?? formData.get("hcaptcha_token") ?? "",
  );
  const [captcha_ok] = await verify_hcaptcha(hcaptcha_token, ip);
  if (!captcha_ok) {
    security.record_failure(username);
    await set_flash(CAPTCHA_VERIFICATION_ERROR, "warning");
    redirect("/admin/login");
  }

  const outcome = await auth_service().authenticate_admin(username, password);

  if (outcome.locked) {
    security.record_failure(username);
    await set_flash(outcome.message, "danger");
    redirect("/admin/login");
  }

  if (!outcome.user) {
    security.record_failure(username);
    await set_flash("Invalid username or password.", "warning");
    redirect("/admin/login");
  }

  const user = outcome.user as Record<string, any>;
  const session = await SessionStore.load();
  session.set("_login_success", true);
  session.delete("username");
  session.delete("user_id");
  session.delete("role");
  session.delete("profile_image");
  session.set("username", user.username || username);
  session.set("user_id", String(user._id ?? ""));
  session.set("role", user.role ?? ROLE_ADMIN);
  session.set("profile_image", user.profile_image ?? null);
  session.set("_admin_otp_pending", true);
  session.delete(MFA_VERIFIED_SESSION_KEY);
  if (remember) {
    session.set("_remember_me", true);
  }
  await session.save();

  await register_session({
    jti: session.jti,
    user_id: String(user.id ?? ""),
    username: String(user.username || username),
    ip,
    user_agent: header_map["user-agent"] ?? "",
    expires_at: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  });

  security.record_success(username);
  redirect("/admin/login");
}

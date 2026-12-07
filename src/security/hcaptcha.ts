export const HCAPTCHA_VERIFY_URL = "https://hcaptcha.com/siteverify";
export const HCAPTCHA_SCRIPT_URL = "https://hcaptcha.com/1/api.js";

export type HcaptchaResult = [boolean, Record<string, any>];

export function hcaptcha_enabled(): boolean {
  const raw = process.env.HCAPTCHA_ENABLED ?? "true";
  return !["false", "0", "no", "off"].includes(raw.trim().toLowerCase());
}

export async function verify_hcaptcha(
  token: string,
  remote_ip: string | null = null,
): Promise<HcaptchaResult> {
  if (!hcaptcha_enabled()) {
    return [true, { success: true, bypass: true }];
  }

  if (!token) {
    return [false, { error: "missing-token" }];
  }

  const body = new URLSearchParams();
  body.set("secret", process.env.HCAPTCHA_SECRET_KEY ?? "");
  body.set("response", token);

  if (remote_ip) {
    const candidate = remote_ip.includes(",") ? remote_ip.split(",")[0].trim() : remote_ip;
    body.set("remoteip", candidate);
  }

  try {
    const response = await fetch(HCAPTCHA_VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return [false, { error: "request-failed", status: response.status }];
    }
    const result = (await response.json()) as Record<string, any>;
    return [Boolean(result.success), result];
  } catch (error) {
    return [false, { error: "request-failed", exception: String(error) }];
  }
}

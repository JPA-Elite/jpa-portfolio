import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HCAPTCHA_SCRIPT_URL } from "@/security/hcaptcha";

const page_source = fs.readFileSync(
  path.join(process.cwd(), "src", "app", "admin", "login", "page.tsx"),
  "utf-8"
);

const form_source = fs.readFileSync(
  path.join(process.cwd(), "src", "components", "admin", "AdminLoginForm.tsx"),
  "utf-8"
);

describe("admin login hydration safety", () => {
  it("loads hCaptcha through next/script after hydration", () => {
    expect(page_source).toContain('strategy="afterInteractive"');
    expect(HCAPTCHA_SCRIPT_URL).toBe("https://hcaptcha.com/1/api.js");
    expect(page_source).toContain("HCAPTCHA_SCRIPT_URL");
    expect(page_source).not.toMatch(/<script[^>]*hcaptcha\.com/);
  });

  it("loads third party CDN scripts in document order after the hydration targets", () => {
    const jquery = page_source.indexOf("jquery@3.6.4");
    const bootstrap = page_source.indexOf("bootstrap@4.6.2");
    const adminlte = page_source.indexOf("admin-lte@3.2/dist/js");
    expect(jquery).toBeGreaterThan(-1);
    expect(bootstrap).toBeGreaterThan(jquery);
    expect(adminlte).toBeGreaterThan(bootstrap);
  });

  it("suppresses hydration warnings inside the hcaptcha widget", () => {
    expect(form_source).toContain('className="h-captcha"');
    expect(form_source).toMatch(/className="h-captcha"[^>]*suppressHydrationWarning/);
  });
});

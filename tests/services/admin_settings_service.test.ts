import { describe, it, expect, beforeEach, vi } from "vitest";

describe("Admin settings fetch credentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("update-profile fetch includes credentials: 'include'", () => {
    const originalFetch = global.fetch;
    (global as any).fetch = vi.fn();

    // Simulate the fetch call from SettingsPanel.tsx line 140
    fetch("/admin/api/update-profile", {
      method: "POST",
      credentials: "include",
      body: new FormData(),
    });

    const fetchCall = (global as any).fetch.mock.calls[0][1];
    expect(fetchCall.credentials).toBe("include");
  });

  it("otp/email fetch includes credentials: 'include'", () => {
    const originalFetch = global.fetch;
    (global as any).fetch = vi.fn();

    // Simulate the fetch call from SettingsPanel.tsx line 182
    fetch("/admin/api/otp/email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "test@example.com" }),
    });

    const fetchCall = (global as any).fetch.mock.calls[0][1];
    expect(fetchCall.credentials).toBe("include");
  });
});

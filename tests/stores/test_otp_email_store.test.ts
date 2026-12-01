import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { use_otp_email } from "@/stores/admin-settings";

function json_response(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

function reset_store(): void {
  use_otp_email.setState({
    email: "",
    loading: true,
    error: "",
    pending: false,
    loaded: false,
  });
}

describe("use_otp_email", () => {
  const fetch_mock = vi.fn();

  beforeEach(() => {
    fetch_mock.mockReset();
    vi.stubGlobal("fetch", fetch_mock);
    vi.useFakeTimers();
    reset_store();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("loads the email and holds the skeleton for the minimum time", async () => {
    fetch_mock.mockResolvedValue(json_response({ ok: true, email: "admin@example.com" }));

    await use_otp_email.getState().load();

    expect(fetch_mock).toHaveBeenCalledWith("/admin/api/otp/email", { credentials: "include" });
    expect(use_otp_email.getState().email).toBe("admin@example.com");
    expect(use_otp_email.getState().error).toBe("");
    expect(use_otp_email.getState().loading).toBe(true);

    vi.advanceTimersByTime(1499);
    expect(use_otp_email.getState().loading).toBe(true);

    vi.advanceTimersByTime(1);
    expect(use_otp_email.getState().loading).toBe(false);
    expect(use_otp_email.getState().loaded).toBe(true);
  });

  it("stores the message returned for an unsuccessful payload", async () => {
    fetch_mock.mockResolvedValue(
      json_response({ ok: false, message: "No OTP email configured." }),
    );

    await use_otp_email.getState().load();

    expect(use_otp_email.getState().email).toBe("");
    expect(use_otp_email.getState().error).toBe("No OTP email configured.");
    expect(use_otp_email.getState().loading).toBe(true);

    vi.advanceTimersByTime(1500);
    expect(use_otp_email.getState().loading).toBe(false);
    expect(use_otp_email.getState().loaded).toBe(true);
  });

  it("uses a fallback error when the request fails", async () => {
    fetch_mock.mockResolvedValue(json_response({}, false));

    await use_otp_email.getState().load();

    expect(use_otp_email.getState().error).toBe("Failed to load OTP email.");
  });

  it("uses a fallback error when the network request rejects", async () => {
    fetch_mock.mockRejectedValue(new Error("boom"));

    await use_otp_email.getState().load();

    expect(use_otp_email.getState().error).toBe("Failed to load OTP email.");
    expect(use_otp_email.getState().email).toBe("");
  });

  it("shares one request while a load is pending", async () => {
    let resolve_request: (value: Response) => void = () => {};
    fetch_mock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolve_request = resolve;
      }),
    );

    const first = use_otp_email.getState().load();
    const second = use_otp_email.getState().load();
    expect(fetch_mock).toHaveBeenCalledTimes(1);

    resolve_request(json_response({ ok: true, email: "admin@example.com" }));
    await Promise.all([first, second]);
    vi.advanceTimersByTime(1500);

    expect(use_otp_email.getState().email).toBe("admin@example.com");
    expect(use_otp_email.getState().loaded).toBe(true);
  });

  it("does not fetch again once the email has loaded", async () => {
    fetch_mock.mockResolvedValue(json_response({ ok: true, email: "admin@example.com" }));

    await use_otp_email.getState().load();
    vi.advanceTimersByTime(1500);
    await use_otp_email.getState().load();

    expect(fetch_mock).toHaveBeenCalledTimes(1);
  });

  it("saves the email and updates the cache", async () => {
    fetch_mock.mockResolvedValue(json_response({ ok: true, email: "new@example.com" }));

    const result = await use_otp_email.getState().save("new@example.com");

    expect(fetch_mock).toHaveBeenCalledWith("/admin/api/otp/email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "new@example.com" }),
    });
    expect(result).toEqual({ ok: true, message: "OTP email updated successfully." });
    expect(use_otp_email.getState().email).toBe("new@example.com");
    expect(use_otp_email.getState().error).toBe("");
  });

  it("stores the server message when the save is rejected", async () => {
    fetch_mock.mockResolvedValue(
      json_response({ ok: false, message: "Unable to save OTP email." }),
    );

    const result = await use_otp_email.getState().save("new@example.com");

    expect(result).toEqual({ ok: false, message: "Unable to save OTP email." });
    expect(use_otp_email.getState().error).toBe("Unable to save OTP email.");
    expect(use_otp_email.getState().email).toBe("");
  });

  it("uses a fallback message when the save request fails", async () => {
    fetch_mock.mockRejectedValue(new Error("offline"));

    const result = await use_otp_email.getState().save("new@example.com");

    expect(result).toEqual({
      ok: false,
      message: "Something went wrong while saving OTP email.",
    });
    expect(use_otp_email.getState().error).toBe(
      "Something went wrong while saving OTP email.",
    );
  });

  it("updates the cached email and error", () => {
    use_otp_email.getState().set_email("new@example.com");
    use_otp_email.getState().set_error("Unable to save OTP email.");

    expect(use_otp_email.getState().email).toBe("new@example.com");
    expect(use_otp_email.getState().error).toBe("Unable to save OTP email.");

    use_otp_email.getState().set_error("");
    expect(use_otp_email.getState().error).toBe("");
  });
});

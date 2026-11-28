import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    check_rate_limit: vi.fn(),
    increment_count: vi.fn(),
    save_booking: vi.fn(),
    send_booking_email: vi.fn(),
  },
  verify_hcaptcha: vi.fn(),
  get_request_ip: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  booking_service: () => state.service,
}));

vi.mock("@/security/hcaptcha", () => ({
  verify_hcaptcha: state.verify_hcaptcha,
}));

vi.mock("@/security/ddos_guard", () => ({
  get_request_ip: state.get_request_ip,
}));

import { booking_send_route } from "@/Controllers/api/BookingController";
import {
  BOOKING_EMAIL_SENT_MSG,
  BOOKING_RATE_LIMIT_ERROR,
  CAPTCHA_VERIFICATION_ERROR,
} from "@/constants/messages";

const VALID_BODY = {
  name: " Jane Doe ",
  email: " jane@example.com ",
  preferred_date: "2026-12-01",
  preferred_time: "10:00",
  message: " Let's talk ",
  service: " web ",
  hcaptcha_token: " token ",
};

function request(body: Record<string, unknown> = VALID_BODY): Request {
  return new Request("http://localhost/api/booking-send", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "8.8.8.8" },
    body: JSON.stringify(body),
  });
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("booking_send_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.verify_hcaptcha.mockReset();
    state.verify_hcaptcha.mockResolvedValue([true, null]);
    state.get_request_ip.mockReset();
    state.get_request_ip.mockReturnValue("8.8.8.8");
    state.service.check_rate_limit.mockReturnValue([true, 0]);
    state.service.increment_count.mockReturnValue(undefined);
    state.service.save_booking.mockResolvedValue(undefined);
    state.service.send_booking_email.mockResolvedValue(undefined);
  });

  it("validates the submitted fields", async () => {
    const response = await booking_send_route(request({}));

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.name).toBe("Full name is required.");
    expect(state.verify_hcaptcha).not.toHaveBeenCalled();
  });

  it("rejects an invalid email format", async () => {
    const response = await booking_send_route(request({ ...VALID_BODY, email: "not-an-email" }));

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.email).toBe("Invalid email format.");
  });

  it("fails when the captcha is rejected", async () => {
    state.verify_hcaptcha.mockResolvedValue([false, "invalid"]);

    const response = await booking_send_route(request());

    expect(state.verify_hcaptcha).toHaveBeenCalledWith("token", "8.8.8.8");
    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ ok: false, message: CAPTCHA_VERIFICATION_ERROR });
  });

  it("stores and emails the booking with trimmed fields", async () => {
    const response = await booking_send_route(request());

    expect(state.service.increment_count).toHaveBeenCalledWith("8.8.8.8");
    expect(state.service.save_booking).toHaveBeenCalledWith(
      {
        name: "Jane Doe",
        email: "jane@example.com",
        preferred_date: "2026-12-01",
        preferred_time: "10:00",
        message: "Let's talk",
        service: "web",
      },
      "8.8.8.8",
    );
    expect(state.service.send_booking_email).toHaveBeenCalled();
    expect(await payload(response)).toEqual({ ok: true, message: BOOKING_EMAIL_SENT_MSG });
  });

  it("rate limits repeated submissions", async () => {
    state.service.check_rate_limit.mockReturnValue([false, 150]);

    const response = await booking_send_route(request());

    expect(response.status).toBe(429);
    expect(await payload(response)).toEqual({
      ok: false,
      message: BOOKING_RATE_LIMIT_ERROR.replace("{retry_after}", "2"),
      retry_after_seconds: 150,
    });
    expect(state.service.save_booking).not.toHaveBeenCalled();
  });

  it("reports delivery failures", async () => {
    state.service.send_booking_email.mockRejectedValue(new Error("SMTP down"));

    const response = await booking_send_route(request());

    expect(await payload(response)).toEqual({ ok: false, message: "Error: SMTP down" });
  });
});

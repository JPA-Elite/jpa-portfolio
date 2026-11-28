import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  cache: {
    get: vi.fn(),
    set: vi.fn(),
  },
  sendMail: vi.fn(),
}));

vi.mock("@/lib/cache", () => ({
  cache: state.cache,
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({ sendMail: state.sendMail }),
  },
}));

import { BookingService } from "@/Services/BookingService";

function repository() {
  return {
    insert_booking: vi.fn(),
  };
}

describe("BookingService", () => {
  let repo: ReturnType<typeof repository>;
  let service: BookingService;

  beforeEach(() => {
    repo = repository();
    service = new BookingService(repo as any);
    state.cache.get.mockReset();
    state.cache.set.mockReset();
    state.cache.get.mockReturnValue(undefined);
    state.sendMail.mockReset();
    state.sendMail.mockResolvedValue({});
  });

  it("allows requests below the rate limit", () => {
    state.cache.get.mockReturnValue(9);

    expect(service.check_rate_limit("1.1.1.1")).toEqual([true, 0]);
  });

  it("blocks requests at the rate limit with a retry window", () => {
    state.cache.get.mockReturnValue(10);

    const [allowed, retry_after] = service.check_rate_limit("1.1.1.1");
    const expected = 3600 - (Math.floor(Date.now() / 1000) % 3600);

    expect(allowed).toBe(false);
    expect(retry_after).toBe(expected);
  });

  it("keeps separate buckets per ip", () => {
    service.increment_count("1.1.1.1");
    service.increment_count("2.2.2.2");

    const first_key = state.cache.set.mock.calls[0][0];
    const second_key = state.cache.set.mock.calls[1][0];
    expect(first_key).toMatch(/^booking_rate:[a-f0-9]{24}:\d+$/);
    expect(first_key).not.toBe(second_key);
  });

  it("increments and stores the counter for a full window", () => {
    state.cache.get.mockReturnValue(2);

    expect(service.increment_count("1.1.1.1")).toBe(3);
    expect(state.cache.set).toHaveBeenCalledWith(expect.any(String), 3, 3660);
  });

  it("stores the booking with defaults", async () => {
    repo.insert_booking.mockResolvedValue(undefined);

    await service.save_booking(
      {
        name: "Jane",
        email: "jane@example.com",
        preferred_date: "2026-12-01",
        preferred_time: "10:00",
        message: "Hello",
      },
      "1.1.1.1",
    );

    const doc = repo.insert_booking.mock.calls[0][0];
    expect(doc).toMatchObject({
      name: "Jane",
      email: "jane@example.com",
      service: null,
      ip_address: "1.1.1.1",
      read: false,
    });
    expect(doc.created_at).toBeInstanceOf(Date);
  });

  it("formats times for emails", () => {
    expect(BookingService._format_time_ampm("09:30")).toBe("9:30 AM");
    expect(BookingService._format_time_ampm("13:05")).toBe("1:05 PM");
    expect(BookingService._format_time_ampm("00:15")).toBe("12:15 AM");
    expect(BookingService._format_time_ampm("12:00")).toBe("12:00 PM");
  });

  it("sends the booking email with the formatted body", async () => {
    await service.send_booking_email({
      name: "Jane",
      email: "jane@example.com",
      preferred_date: "2026-12-01",
      preferred_time: "13:05",
      message: "Hello",
      service: "web",
    });

    const mail = state.sendMail.mock.calls[0][0];
    expect(mail.to).toBe(service.smtp_username || service.smtp_from);
    expect(mail.subject).toBe("New Booking Request - JPA Portfolio");
    expect(mail.text).toContain("Name: Jane");
    expect(mail.text).toContain("Time: 1:05 PM");
    expect(mail.text).toContain("Service: web");
  });

  it("omits the service line when no service was picked", async () => {
    await service.send_booking_email({
      name: "Jane",
      email: "jane@example.com",
      preferred_date: "2026-12-01",
      preferred_time: "08:00",
      message: "Hello",
    });

    expect(state.sendMail.mock.calls[0][0].text).not.toContain("Service:");
  });
});

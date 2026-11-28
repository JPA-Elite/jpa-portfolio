import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { IAuthRepository } from "@/Repositories/Interfaces/IAuthRepository";

const mailer = vi.hoisted(() => ({
  send_mail: vi.fn(async (_mail: Record<string, string>) => ({})),
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({ sendMail: mailer.send_mail }),
  },
}));

import { OtpService } from "@/Services/OtpService";

class FakeAuthRepository implements IAuthRepository {
  doc: MongoDocument = { _id: "user-1", email: "admin@example.com" };

  async find_by_username(): Promise<MongoDocument | null> {
    return null;
  }

  async find_by_id(id: string): Promise<MongoDocument | null> {
    return id === "user-1" ? { ...this.doc } : null;
  }

  async update_user(_id: string, data: MongoDocument): Promise<unknown> {
    this.doc = { ...this.doc, ...data };
    return {};
  }

  async get_face_records(): Promise<MongoDocument> {
    return this.doc;
  }

  async update_face_reference(): Promise<boolean> {
    return true;
  }

  async update_face_verified(): Promise<boolean> {
    return true;
  }

  async get_user_email(): Promise<string> {
    return String(this.doc.email ?? "");
  }
}

function build_service(repository: IAuthRepository): OtpService {
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USERNAME = "mailer@example.com";
  process.env.SMTP_PASSWORD = "secret";
  process.env.SMTP_FROM = "mailer@example.com";
  process.env.ADMIN_OTP_LENGTH = "6";
  process.env.ADMIN_OTP_TTL_SECONDS = "300";
  process.env.ADMIN_OTP_COOLDOWN_SECONDS = "60";
  process.env.ADMIN_OTP_MAX_ATTEMPTS = "3";

  return new OtpService(repository);
}

function now_seconds(): number {
  return Date.now() / 1000;
}

describe("OtpService.send_otp", () => {
  beforeEach(() => {
    mailer.send_mail.mockClear();
  });

  it("stores a numeric code and emails it", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);

    const message = await service.send_otp("user-1", " admin@example.com ");

    expect(message).toBe("OTP sent to your email.");
    expect(repository.doc.admin_otp_code).toMatch(/^\d{6}$/);
    expect(repository.doc.admin_otp_expires_at).toBeGreaterThan(now_seconds());
    expect(mailer.send_mail).toHaveBeenCalledTimes(1);

    const payload = mailer.send_mail.mock.calls[0][0];
    expect(payload.to).toBe("admin@example.com");
    expect(payload.text).toContain(repository.doc.admin_otp_code);
  });

  it("rejects missing user, email and SMTP configuration", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);

    await expect(service.send_otp("", "admin@example.com")).rejects.toThrow("Missing user_id");
    await expect(service.send_otp("user-1", "   ")).rejects.toThrow("Missing email");

    delete process.env.SMTP_HOST;
    const unconfigured = new OtpService(repository);

    await expect(unconfigured.send_otp("user-1", "admin@example.com")).rejects.toThrow(
      "SMTP is not configured",
    );

    build_service(repository);
  });
});

describe("OtpService.verify_otp", () => {
  it("accepts the stored code and clears it", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);
    await service.send_otp("user-1", "admin@example.com");

    const outcome = await service.verify_otp("user-1", String(repository.doc.admin_otp_code));

    expect(outcome).toEqual({
      ok: true,
      reason: "ok",
      message: "OTP verified",
      attempts_remaining: null,
      retry_after_seconds: null,
    });
    expect(repository.doc.admin_otp_code).toBe("");
    expect(repository.doc.admin_otp_attempts).toBe(0);
  });

  it("counts invalid attempts", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);
    await service.send_otp("user-1", "admin@example.com");

    const outcome = await service.verify_otp("user-1", "000000");

    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe("invalid");
    expect(outcome.attempts_remaining).toBe(2);
    expect(outcome.message).toContain("Attempts remaining: 2");
    expect(repository.doc.admin_otp_attempts).toBe(1);
  });

  it("locks the user out after the maximum attempts", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);
    await service.send_otp("user-1", "admin@example.com");

    await service.verify_otp("user-1", "000000");
    await service.verify_otp("user-1", "000000");
    const last = await service.verify_otp("user-1", "000000");

    expect(last.ok).toBe(false);
    expect(last.attempts_remaining).toBe(0);
    expect(last.retry_after_seconds).toBe(60);
    expect(repository.doc.admin_otp_cooldown_until).toBeGreaterThan(now_seconds());
    expect(repository.doc.admin_otp_attempts).toBe(0);
  });

  it("reports an expired code", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);
    await service.send_otp("user-1", "admin@example.com");
    repository.doc.admin_otp_expires_at = now_seconds() - 10;

    const outcome = await service.verify_otp("user-1", String(repository.doc.admin_otp_code));

    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe("expired");
    expect(outcome.message).toContain("OTP expired");
  });

  it("refuses verification during a cooldown", async () => {
    const repository = new FakeAuthRepository();
    repository.doc.admin_otp_cooldown_until = now_seconds() + 30;
    const service = build_service(repository);

    const outcome = await service.verify_otp("user-1", "123456");

    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe("cooldown");
    expect(outcome.retry_after_seconds).toBeGreaterThan(0);
    expect(outcome.retry_after_seconds).toBeLessThanOrEqual(30);
  });

  it("rejects unauthenticated or empty submissions", async () => {
    const service = build_service(new FakeAuthRepository());

    expect(await service.verify_otp("", "123456")).toMatchObject({
      ok: false,
      message: "Not authenticated.",
    });
    expect(await service.verify_otp("user-1", "  ")).toMatchObject({
      ok: false,
      message: "Missing OTP.",
    });
  });
});

describe("OtpService helpers", () => {
  it("reports cooldown remaining time", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);

    expect(await service.get_cooldown_remaining_seconds("user-1")).toBe(0);

    repository.doc.admin_otp_cooldown_until = now_seconds() + 45;
    expect(await service.get_cooldown_remaining_seconds("user-1")).toBeGreaterThan(40);
  });

  it("delegates email reads and writes to the repository", async () => {
    const repository = new FakeAuthRepository();
    const service = build_service(repository);

    expect(await service.get_user_email("user-1")).toBe("admin@example.com");

    await service.update_user_email("user-1", "security@example.com");
    expect(repository.doc.email).toBe("security@example.com");
  });
});

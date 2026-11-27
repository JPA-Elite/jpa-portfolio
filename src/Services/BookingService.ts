import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { cache } from "@/lib/cache";
import type { IBookingRequestRepository } from "@/Repositories/Interfaces/IBookingRequestRepository";
import type { MongoDocument } from "@/Repositories/BaseRepository";

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

function envInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}

export class BookingService {
  static readonly RATE_LIMIT = 10;
  static readonly RATE_WINDOW = 3600;

  readonly smtp_host: string;
  readonly smtp_port: number;
  readonly smtp_username: string;
  readonly smtp_password: string;
  readonly smtp_from: string;
  readonly smtp_from_name: string;
  readonly smtp_use_tls: boolean;
  readonly smtp_use_ssl: boolean;
  readonly repository: IBookingRequestRepository;

  constructor(repository: IBookingRequestRepository) {
    this.smtp_host = process.env.SMTP_HOST ?? "";
    this.smtp_port = envInt("SMTP_PORT", 587);
    this.smtp_username = process.env.SMTP_USERNAME ?? "";
    this.smtp_password = process.env.SMTP_PASSWORD ?? "";
    this.smtp_from = process.env.SMTP_FROM ?? this.smtp_username;
    this.smtp_from_name = (process.env.SMTP_FROM_NAME ?? "").trim();
    this.smtp_use_tls = envBool("SMTP_USE_TLS", true);
    this.smtp_use_ssl = envBool("SMTP_USE_SSL", false);
    this.repository = repository;
  }

  _rate_limit_key(ip_hash: string): string {
    const now = Math.floor(Date.now() / 1000);
    const bucket = Math.floor(now / BookingService.RATE_WINDOW);
    return `booking_rate:${ip_hash}:${bucket}`;
  }

  check_rate_limit(ip_address: string): [boolean, number] {
    const ip_hash = crypto.createHash("sha256").update(ip_address, "utf-8").digest("hex").slice(0, 24);
    const key = this._rate_limit_key(ip_hash);
    const count = cache.get<number>(key) ?? 0;

    if (count >= BookingService.RATE_LIMIT) {
      const now = Math.floor(Date.now() / 1000);
      const retry_after = BookingService.RATE_WINDOW - (now % BookingService.RATE_WINDOW);
      return [false, retry_after];
    }

    return [true, 0];
  }

  increment_count(ip_address: string): number {
    const ip_hash = crypto.createHash("sha256").update(ip_address, "utf-8").digest("hex").slice(0, 24);
    const key = this._rate_limit_key(ip_hash);
    const count = (cache.get<number>(key) ?? 0) + 1;
    cache.set(key, count, BookingService.RATE_WINDOW + 60);
    return count;
  }

  async save_booking(data: MongoDocument, ip_address: string): Promise<void> {
    const doc: MongoDocument = {
      name: data.name,
      email: data.email,
      preferred_date: data.preferred_date,
      preferred_time: data.preferred_time,
      message: data.message,
      service: data.service ?? null,
      ip_address,
      created_at: new Date(),
      read: false,
    };
    await this.repository.insert_booking(doc);
  }

  static _format_time_ampm(time_str: string): string {
    try {
      const [h, m] = String(time_str).split(":");
      const hour = Number.parseInt(h, 10);
      const ampm = hour < 12 ? "AM" : "PM";
      let hour12 = hour % 12;
      if (hour12 === 0) {
        hour12 = 12;
      }
      return `${hour12}:${m} ${ampm}`;
    } catch {
      return time_str;
    }
  }

  async send_booking_email(data: MongoDocument): Promise<void> {
    const to_email = this.smtp_username || this.smtp_from;
    const subject = "New Booking Request - JPA Portfolio";

    const time_display = BookingService._format_time_ampm(data.preferred_time);
    const service_line = data.service ? `\nService: ${data.service}` : "";
    const separator = "─".repeat(40);

    const body =
      `New Booking Request\n` +
      `${separator}\n` +
      `Name: ${data.name}\n` +
      `Email: ${data.email}\n` +
      `Date: ${data.preferred_date}\n` +
      `Time: ${time_display}` +
      `${service_line}\n` +
      `Message: ${data.message}\n` +
      `${separator}\n` +
      `Sent via JPA Portfolio Booking System`;

    const transporter = nodemailer.createTransport({
      host: this.smtp_host,
      port: this.smtp_port,
      secure: this.smtp_use_ssl,
      requireTLS: !this.smtp_use_ssl && this.smtp_use_tls,
      auth: {
        user: this.smtp_username,
        pass: this.smtp_password,
      },
      connectionTimeout: 15000,
    });

    await transporter.sendMail({
      from: this.smtp_from_name
        ? `${this.smtp_from_name} <${this.smtp_from}>`
        : this.smtp_from,
      to: to_email,
      subject,
      text: body,
    });
  }
}

import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class BookingRequest extends BaseRequest {
  validated(_route?: string): ValidatedResult {
    const payload = this.ctx.json ?? {};
    const name = String(payload.name ?? "").trim();
    const email = String(payload.email ?? "").trim();
    const preferred_date = String(payload.preferred_date ?? "").trim();
    const preferred_time = String(payload.preferred_time ?? "").trim();
    const message = String(payload.message ?? "").trim();

    if (!this._require("name", name, "Full name is required.")) {
      return this._invalid(this._errors);
    }
    if (name.length > 50) {
      this._errors.name = "Full name must be at most 50 characters.";
      return this._invalid(this._errors);
    }

    if (!this._require("email", email, "Email is required.")) {
      return this._invalid(this._errors);
    }
    if (!EMAIL_PATTERN.test(email)) {
      this._errors.email = "Invalid email format.";
      return this._invalid(this._errors);
    }

    if (!this._require("preferred_date", preferred_date, "Preferred date is required.")) {
      return this._invalid(this._errors);
    }

    if (!this._require("preferred_time", preferred_time, "Preferred time is required.")) {
      return this._invalid(this._errors);
    }

    if (!this._require("message", message, "Message is required.")) {
      return this._invalid(this._errors);
    }
    if (message.length > 500) {
      this._errors.message = "Message must be at most 500 characters.";
      return this._invalid(this._errors);
    }

    const service = String(payload.service ?? "").trim() || null;

    return this._success_response({
      name,
      email,
      preferred_date,
      preferred_time,
      message,
      service,
    });
  }
}

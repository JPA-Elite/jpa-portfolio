import { stringId } from "@/utils/mongo";

function parseCreatedAt(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

export class BookingRequest {
  _id: string | null;
  name: string;
  email: string;
  preferred_date: string;
  preferred_time: string;
  message: string;
  ip_address: string;
  created_at: Date;
  read: boolean;
  service: unknown;

  constructor(params: {
    name?: string;
    email?: string;
    preferred_date?: string;
    preferred_time?: string;
    message?: string;
    ip_address?: string;
    created_at?: unknown;
    read?: boolean;
    service?: unknown;
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.name = params.name ?? "";
    this.email = params.email ?? "";
    this.preferred_date = params.preferred_date ?? "";
    this.preferred_time = params.preferred_time ?? "";
    this.message = params.message ?? "";
    this.ip_address = params.ip_address ?? "";
    this.created_at = params.created_at ? parseCreatedAt(params.created_at) : new Date();
    this.read = params.read ?? false;
    this.service = params.service ?? null;
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      name: this.name,
      email: this.email,
      preferred_date: this.preferred_date,
      preferred_time: this.preferred_time,
      message: this.message,
      ip_address: this.ip_address,
      created_at: this.created_at,
      read: this.read,
      service: this.service,
    };
    if (this._id !== null) {
      data._id = String(this._id);
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): BookingRequest {
    const source = data ?? {};
    return new BookingRequest({
      _id: source._id,
      name: source.name ?? "",
      email: source.email ?? "",
      preferred_date: source.preferred_date ?? "",
      preferred_time: source.preferred_time ?? "",
      message: source.message ?? "",
      ip_address: source.ip_address ?? "",
      created_at: source.created_at,
      read: source.read ?? false,
      service: source.service,
    });
  }
}

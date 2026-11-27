import { HTTPStatus } from "@/core/configurations";

export type ValidatedResult = [
  Record<string, any> | null,
  Record<string, string> | null,
  number,
];

export type RequestContext = {
  method: string;
  endpoint: string;
  headers: Record<string, string>;
  args: Record<string, string>;
  form: Record<string, string>;
  files: Record<string, File[]>;
  json: Record<string, any> | null;
  view_args: Record<string, string>;
  remote_addr: string;
};

export function emptyRequestContext(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    method: "GET",
    endpoint: "",
    headers: {},
    args: {},
    form: {},
    files: {},
    json: null,
    view_args: {},
    remote_addr: "",
    ...overrides,
  };
}

export async function buildRequestContext(
  request: Request,
  overrides: Partial<RequestContext> = {},
): Promise<RequestContext> {
  const url = new URL(request.url);
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const args: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    args[key] = value;
  });

  const form: Record<string, string> = {};
  const files: Record<string, File[]> = {};
  const contentType = headers["content-type"] ?? "";

  if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    try {
      const formData = await request.clone().formData();
      for (const [key, value] of formData.entries()) {
        if (typeof value === "string") {
          form[key] = value;
        } else {
          const bucket = files[key] ?? [];
          bucket.push(value);
          files[key] = bucket;
        }
      }
    } catch {
      void 0;
    }
  }

  let json: Record<string, any> | null = null;
  if (contentType.includes("application/json")) {
    try {
      const parsed = await request.clone().json();
      if (parsed && typeof parsed === "object") {
        json = parsed as Record<string, any>;
      }
    } catch {
      json = null;
    }
  }

  return {
    method: request.method,
    endpoint: "",
    headers,
    args,
    form,
    files,
    json,
    view_args: {},
    remote_addr: headers["x-forwarded-for"] ?? headers["x-real-ip"] ?? "",
    ...overrides,
  };
}

export class BaseRequest {
  protected _errors: Record<string, string> = {};
  protected ctx: RequestContext;

  constructor(ctx: RequestContext = emptyRequestContext()) {
    this.ctx = ctx;
  }

  validated(_route?: string): ValidatedResult {
    throw new Error("Subclasses must implement validated()");
  }

  _error_response(status_code: number = HTTPStatus.BAD_REQUEST): Record<string, string> {
    return this._errors;
  }

  _invalid(
    errors: Record<string, string>,
    status_code: number = HTTPStatus.BAD_REQUEST,
  ): ValidatedResult {
    return [null, errors, status_code];
  }

  _unknown_route(): ValidatedResult {
    return this._invalid({ _global: "Unknown route." });
  }

  _success_response(data: Record<string, any>): ValidatedResult {
    return [data, null, HTTPStatus.OK];
  }

  _get_form(key: string, defaultValue: any = ""): any {
    const value = this.ctx.form[key];
    return value !== undefined ? value : defaultValue;
  }

  _get_file(key: string): File | null {
    const bucket = this.ctx.files[key];
    if (!bucket || !bucket.length) {
      return null;
    }
    return bucket[0];
  }

  _get_files(key: string): File[] {
    return this.ctx.files[key] ?? [];
  }

  _get_json(key: string, defaultValue: any = null): any {
    const payload = this.ctx.json ?? {};
    const value = payload[key];
    return value !== undefined ? value : defaultValue;
  }

  _get_args(key: string, defaultValue: any = ""): any {
    const value = this.ctx.args[key];
    return value !== undefined ? value : defaultValue;
  }

  _get_int(key: string, defaultValue: number = 0): number {
    const value = this.ctx.args[key];
    const raw = value !== undefined ? value : defaultValue;
    const parsed = Number.parseInt(String(raw), 10);
    return Number.isNaN(parsed) ? defaultValue : parsed;
  }

  _get_form_int(key: string, defaultValue: number = 0): number {
    const value = this.ctx.form[key];
    const raw = value !== undefined ? value : defaultValue;
    const parsed = Number.parseInt(String(raw), 10);
    return Number.isNaN(parsed) ? defaultValue : parsed;
  }

  _client_ip(): string {
    const forwarded = this.ctx.headers["x-forwarded-for"];
    return forwarded !== undefined ? forwarded : this.ctx.remote_addr;
  }

  _parse_json_field(raw_value: any): any {
    if (raw_value === null || raw_value === undefined) {
      return null;
    }
    if (typeof raw_value === "object") {
      return raw_value;
    }
    if (typeof raw_value === "string") {
      try {
        return JSON.parse(raw_value);
      } catch {
        return raw_value;
      }
    }
    return raw_value;
  }

  _parse_bool(value: any, defaultValue: boolean = false): boolean {
    if (value === null || value === undefined) {
      return defaultValue;
    }
    if (typeof value === "boolean") {
      return value;
    }
    if (typeof value === "string") {
      return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
    }
    return Boolean(value);
  }

  _require(key: string, value: any, message: string | null = null): boolean {
    const empty = value === null || value === undefined || (typeof value === "string" && !value.trim());
    if (empty) {
      this._errors[key] = message ?? `The ${key} field is required.`;
      return false;
    }
    return true;
  }

  _json_parse(raw: any): any {
    if (!raw) {
      return null;
    }
    if (typeof raw !== "string") {
      return raw;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

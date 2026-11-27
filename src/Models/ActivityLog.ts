import { stringId } from "@/utils/mongo";

export class ActivityLog {
  _id: string | null;
  method: string;
  path: string;
  status_code: number;
  remote_addr: string;
  timestamp: string;
  body: unknown;
  user_id: unknown;
  user: unknown;
  extra: Record<string, unknown>;

  constructor(
    params: {
      method?: string;
      path?: string;
      status_code?: number;
      remote_addr?: string;
      timestamp?: string;
      body?: unknown;
      user_id?: unknown;
      user?: unknown;
      _id?: unknown;
    } & Record<string, unknown> = {},
  ) {
    const { method, path, status_code, remote_addr, timestamp, body, user_id, user, _id, ...extra } =
      params;
    this._id = stringId(_id);
    this.method = method || "";
    this.path = path || "";
    this.status_code = status_code ?? 0;
    this.remote_addr = remote_addr || "";
    this.timestamp = timestamp || "";
    this.body = body ?? null;
    this.user_id = user_id ?? null;
    this.user = user ?? null;
    this.extra = { ...(extra as Record<string, unknown>) };
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      method: this.method,
      path: this.path,
      status_code: this.status_code,
      remote_addr: this.remote_addr,
      timestamp: this.timestamp,
    };
    if (this.body !== null) {
      data.body = this.body;
    }
    if (this.user_id !== null) {
      data.user_id = this.user_id;
    }
    if (this.user !== null) {
      data.user = this.user;
    }
    Object.assign(data, this.extra);
    if (this._id !== null) {
      data._id = String(this._id);
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): ActivityLog {
    const source = { ...(data ?? {}) };
    const _id = source._id;
    delete source._id;
    return new ActivityLog({ ...source, _id });
  }
}

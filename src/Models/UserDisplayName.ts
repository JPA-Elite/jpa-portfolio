import { stringId } from "@/utils/mongo";

export class UserDisplayName {
  _id: string | null;
  ip_address: string;
  display_name: unknown;
  avatar_url: unknown;
  change_count: number;
  changed_date: unknown;
  avatar_change_count: number;
  avatar_changed_date: unknown;
  extra: Record<string, unknown>;

  constructor(params: Record<string, any> = {}) {
    const {
      ip_address,
      display_name,
      avatar_url,
      change_count,
      changed_date,
      avatar_change_count,
      avatar_changed_date,
      _id,
      ...extra
    } = params;
    this._id = stringId(_id);
    this.ip_address = ip_address || "";
    this.display_name = display_name ?? null;
    this.avatar_url = avatar_url ?? null;
    this.change_count = Number(change_count || 0);
    this.changed_date = changed_date ?? null;
    this.avatar_change_count = Number(avatar_change_count || 0);
    this.avatar_changed_date = avatar_changed_date ?? null;
    this.extra = { ...extra };
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      ip_address: this.ip_address,
      display_name: this.display_name,
      avatar_url: this.avatar_url,
      change_count: this.change_count,
      changed_date: this.changed_date,
      avatar_change_count: this.avatar_change_count,
      avatar_changed_date: this.avatar_changed_date,
    };
    Object.assign(data, this.extra);
    if (this._id !== null) {
      data._id = String(this._id);
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): UserDisplayName {
    const source = { ...(data ?? {}) };
    const _id = source._id;
    delete source._id;
    return new UserDisplayName({ ...source, _id });
  }
}

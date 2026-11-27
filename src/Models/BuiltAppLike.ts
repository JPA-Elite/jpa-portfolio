import { stringId } from "@/utils/mongo";

export class BuiltAppLike {
  _id: string | null;
  app_id: string;
  ip_address: string;
  is_like: boolean;

  constructor(params: {
    app_id?: unknown;
    ip_address?: string;
    is_like?: boolean;
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.app_id = String(params.app_id);
    this.ip_address = params.ip_address ?? "";
    this.is_like = Boolean(params.is_like ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      app_id: this.app_id,
      ip_address: this.ip_address,
      is_like: this.is_like,
    };
    if (this._id) {
      data._id = this._id;
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): BuiltAppLike {
    const source = data ?? {};
    return new BuiltAppLike({
      app_id: source.app_id,
      ip_address: source.ip_address,
      is_like: source.is_like ?? true,
      _id: source._id,
    });
  }
}

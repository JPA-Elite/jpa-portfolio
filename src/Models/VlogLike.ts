import { stringId } from "@/utils/mongo";

export class VlogLike {
  _id: string | null;
  vlog_id: string;
  ip_address: string;
  like: boolean;

  constructor(params: { vlog_id?: unknown; ip_address?: string; like?: boolean; _id?: unknown }) {
    this._id = stringId(params._id);
    this.vlog_id = String(params.vlog_id);
    this.ip_address = params.ip_address ?? "";
    this.like = Boolean(params.like ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      vlog_id: this.vlog_id,
      ip_address: this.ip_address,
      like: this.like,
    };
    if (this._id) {
      data._id = this._id;
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): VlogLike {
    const source = data ?? {};
    return new VlogLike({
      vlog_id: source.vlog_id,
      ip_address: source.ip_address,
      like: source.like ?? true,
      _id: source._id,
    });
  }
}

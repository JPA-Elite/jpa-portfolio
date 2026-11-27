import { stringId } from "@/utils/mongo";

export class MusicLike {
  _id: string | null;
  music_id: string;
  ip_address: string;
  is_like: boolean;

  constructor(params: { music_id?: unknown; ip_address?: string; is_like?: boolean; _id?: unknown }) {
    this._id = stringId(params._id);
    this.music_id = String(params.music_id);
    this.ip_address = params.ip_address ?? "";
    this.is_like = Boolean(params.is_like ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      music_id: this.music_id,
      ip_address: this.ip_address,
      is_like: this.is_like,
    };
    if (this._id) {
      data._id = this._id;
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): MusicLike {
    const source = data ?? {};
    return new MusicLike({
      music_id: source.music_id,
      ip_address: source.ip_address,
      is_like: source.is_like ?? true,
      _id: source._id,
    });
  }
}

import { stringId } from "@/utils/mongo";

export class GalleryLike {
  _id: string | null;
  gallery_id: string;
  ip_address: string;
  like: boolean;

  constructor(params: { gallery_id?: unknown; ip_address?: string; like?: boolean; _id?: unknown }) {
    this._id = stringId(params._id);
    this.gallery_id = String(params.gallery_id);
    this.ip_address = params.ip_address ?? "";
    this.like = Boolean(params.like ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      gallery_id: this.gallery_id,
      ip_address: this.ip_address,
      like: this.like,
    };
    if (this._id) {
      data._id = this._id;
    }
    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): GalleryLike {
    const source = data ?? {};
    return new GalleryLike({
      gallery_id: source.gallery_id,
      ip_address: source.ip_address,
      like: source.like ?? true,
      _id: source._id,
    });
  }
}

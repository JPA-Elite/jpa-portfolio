import { asObjectId, stringId } from "@/utils/mongo";

export class GalleryComment {
  _id: unknown;
  gallery_id: unknown;
  author_name: unknown;
  text: unknown;
  ip_address: unknown;
  liked_ips: unknown[];
  created_at: unknown;

  constructor(params: {
    gallery_id?: unknown;
    author_name?: unknown;
    text?: unknown;
    ip_address?: unknown;
    liked_ips?: unknown[];
    _id?: unknown;
    created_at?: unknown;
  }) {
    this._id = params._id ?? null;
    this.gallery_id = params.gallery_id ?? null;
    this.author_name = params.author_name ?? null;
    this.text = params.text ?? null;
    this.ip_address = params.ip_address ?? null;
    this.liked_ips = params.liked_ips !== undefined && params.liked_ips !== null ? params.liked_ips : [];
    this.created_at = params.created_at ? params.created_at : new Date();
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      gallery_id: this.gallery_id,
      author_name: this.author_name,
      text: this.text,
      ip_address: this.ip_address,
      liked_ips: this.liked_ips,
      created_at: this.created_at,
    };

    if (this._id !== null && this._id !== undefined) {
      data._id = stringId(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): GalleryComment | null {
    if (!data) {
      return null;
    }

    return new GalleryComment({
      gallery_id: data.gallery_id,
      author_name: data.author_name,
      text: data.text,
      ip_address: data.ip_address,
      liked_ips: data.liked_ips ?? [],
      _id: asObjectId(data._id),
      created_at: data.created_at,
    });
  }
}

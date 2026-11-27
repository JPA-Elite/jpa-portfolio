import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { GalleryLike } from "@/Models/GalleryLike";

export interface IGalleryLikeRepository {
  get_gallery_likes_count_by_id(gallery_id: string): Promise<number>;
  get_gallery_likes_by_id_and_ip(
    gallery_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<MongoDocument | null>;
  add_gallery_like(gallery_like: GalleryLike): Promise<string>;
  update_gallery_like(gallery_like: GalleryLike): Promise<boolean>;
}

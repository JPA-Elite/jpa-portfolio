import type { IGalleryLikeRepository } from "@/Repositories/Interfaces/IGalleryLikeRepository";
import { GalleryLike } from "@/Models/GalleryLike";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class GalleryLikeService {
  readonly repository: IGalleryLikeRepository;

  constructor(repository: IGalleryLikeRepository) {
    this.repository = repository;
  }

  async get_gallery_likes_count_by_id(gallery_id: string): Promise<number> {
    return this.repository.get_gallery_likes_count_by_id(gallery_id);
  }

  async get_gallery_likes_by_id_and_ip(
    gallery_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<GalleryLike | null> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const result = await this.repository.get_gallery_likes_by_id_and_ip(
      gallery_id,
      normalized,
      fields,
    );
    if (!result) {
      return null;
    }

    return GalleryLike.from_dict(result);
  }

  async add_gallery_like(data: MongoDocument): Promise<string> {
    const ip_address = data.ip_address;
    if (ip_address && typeof ip_address === "string" && ip_address.includes(",")) {
      data.ip_address = ip_address.split(",")[0].trim();
    }

    const gallery = GalleryLike.from_dict(data);
    return this.repository.add_gallery_like(gallery);
  }

  async toggle_gallery_like(gallery_id: string, ip_address: string): Promise<Record<string, unknown>> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const existing_like = await this.repository.get_gallery_likes_by_id_and_ip(
      gallery_id,
      normalized,
    );

    if (existing_like) {
      const gallery_like = GalleryLike.from_dict(existing_like);
      const new_like_value = !gallery_like.like;
      gallery_like.like = new_like_value;

      const updated = await this.repository.update_gallery_like(gallery_like);
      return {
        _id: gallery_like._id,
        gallery_id: gallery_like.gallery_id,
        ip_address: gallery_like.ip_address,
        like: new_like_value,
        updated,
      };
    }

    const new_like = new GalleryLike({ gallery_id, ip_address: normalized, like: true });
    const new_id = await this.repository.add_gallery_like(new_like);
    return {
      _id: new_id,
      gallery_id,
      ip_address: normalized,
      like: true,
      created: true,
    };
  }
}

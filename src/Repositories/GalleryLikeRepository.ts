import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IGalleryLikeRepository } from "@/Repositories/Interfaces/IGalleryLikeRepository";
import { MongoCollections } from "@/constants/db_collections";
import { GalleryLike } from "@/Models/GalleryLike";
import { ipBoundaryRegex, splitIpList } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class GalleryLikeRepository extends BaseRepository implements IGalleryLikeRepository {
  constructor() {
    super(MongoCollections.GALLERY_LIKES);
  }

  async get_gallery_likes_count_by_id(gallery_id: string): Promise<number> {
    return this.count_documents({ gallery_id, like: true } as MongoDocument);
  }

  async get_gallery_likes_by_id_and_ip(
    gallery_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<MongoDocument | null> {
    const projection = fields ?? undefined;

    const input_ips = splitIpList(ip_address);
    if (!input_ips.length) {
      return null;
    }

    const regex_conditions = input_ips.map((ip) => ({
      gallery_id,
      ip_address: { $regex: ipBoundaryRegex(ip), $options: "i" },
    }));

    return this.find_one({ $or: regex_conditions } as MongoDocument, projection);
  }

  async add_gallery_like(gallery_like: GalleryLike): Promise<string> {
    const result = await this.insert_one(gallery_like.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_gallery_like(gallery_like: GalleryLike): Promise<boolean> {
    const result = await this.update_one(
      { gallery_id: gallery_like.gallery_id, ip_address: gallery_like.ip_address },
      { $set: { like: gallery_like.like } },
    );
    return result.modifiedCount > 0;
  }
}

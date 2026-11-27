import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IGalleryCommentRepository } from "@/Repositories/Interfaces/IGalleryCommentRepository";
import { MongoCollections } from "@/constants/db_collections";
import { GalleryComment } from "@/Models/GalleryComment";
import { stringId } from "@/utils/mongo";

export class GalleryCommentRepository
  extends BaseRepository
  implements IGalleryCommentRepository
{
  constructor() {
    super(MongoCollections.GALLERY_COMMENTS);
  }

  async find_comments_by_gallery(gallery_id: string): Promise<MongoDocument[]> {
    return this.find({ gallery_id });
  }

  async find__paginate_comments_by_gallery(
    gallery_id: string,
    page: number,
    limit: number,
  ): Promise<MongoDocument[]> {
    const skip = (page - 1) * limit;
    return this.find({ gallery_id }, undefined, [["created_at", -1]], skip, limit);
  }

  async count_comments_by_gallery(gallery_id: string): Promise<number> {
    return this.count_documents({ gallery_id });
  }

  async add_comment(comment: GalleryComment): Promise<string> {
    const result = await this.insert_one(comment.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async find_by_id(comment_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(comment_id) });
  }

  async update_comment(comment: MongoDocument): Promise<unknown> {
    return this.update_one(
      { _id: new ObjectId(String(comment._id)) },
      { $set: comment },
    );
  }

  async delete_by_id(comment_id: string): Promise<{ deletedCount: number }> {
    return this.delete_one({ _id: new ObjectId(comment_id) });
  }

  async delete_all_by_content_and_ip(
    content_key: string,
    content_id: string,
    ip_address: string,
  ): Promise<number> {
    const result = await this.delete_many({
      [content_key]: content_id,
      ip_address,
    } as MongoDocument);
    return result.deletedCount;
  }
}

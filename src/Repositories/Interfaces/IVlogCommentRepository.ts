import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { VlogComment } from "@/Models/VlogComment";

export interface IVlogCommentRepository {
  find_comments_by_vlog(vlog_id: string): Promise<MongoDocument[]>;
  find__paginate_comments_by_vlog(
    vlog_id: string,
    page: number,
    limit: number,
  ): Promise<MongoDocument[]>;
  count_comments_by_vlog(vlog_id: string): Promise<number>;
  count_comments_by_vlog_ids(vlog_ids: string[]): Promise<Record<string, number>>;
  add_comment(comment: VlogComment): Promise<string>;
  find_by_id(comment_id: string): Promise<MongoDocument | null>;
  update_comment(comment: MongoDocument): Promise<unknown>;
  delete_by_id(comment_id: string): Promise<{ deletedCount: number }>;
  delete_all_by_content_and_ip(
    content_key: string,
    content_id: string,
    ip_address: string,
  ): Promise<number>;
}

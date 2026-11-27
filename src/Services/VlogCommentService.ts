import type { IVlogCommentRepository } from "@/Repositories/Interfaces/IVlogCommentRepository";
import type { UserDisplayNameService } from "@/Services/UserDisplayNameService";
import { VlogComment } from "@/Models/VlogComment";
import { DEFAULT_AVATAR_URL } from "@/constants/avatars";
import { num_to_alpha_lower } from "@/utils/data";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class VlogCommentService {
  readonly repository: IVlogCommentRepository;
  readonly display_name_service: UserDisplayNameService | null;

  constructor(
    repository: IVlogCommentRepository,
    display_name_service: UserDisplayNameService | null = null,
  ) {
    this.repository = repository;
    this.display_name_service = display_name_service;
  }

  async count_comments_by_vlog(vlog_id: string): Promise<number> {
    return this.repository.count_comments_by_vlog(vlog_id);
  }

  async count_comments_by_vlog_ids(vlog_ids: string[]): Promise<Record<string, number>> {
    return this.repository.count_comments_by_vlog_ids(vlog_ids);
  }

  async get_comments(
    vlog_id: string,
    ip_address: string | null = null,
    page = 1,
    limit = 10,
  ): Promise<[MongoDocument[], number]> {
    const comments_data = await this.repository.find__paginate_comments_by_vlog(
      vlog_id,
      page,
      limit,
    );
    const total = await this.repository.count_comments_by_vlog(vlog_id);
    const comments: MongoDocument[] = [];

    let normalized_ip = ip_address ?? null;
    if (normalized_ip && normalized_ip.includes(",")) {
      normalized_ip = normalized_ip.split(",")[0].trim();
    }

    let profiles_map: Record<string, any> = {};
    if (this.display_name_service) {
      const comment_ips = comments_data
        .filter((c) => c.ip_address)
        .map((c) => String(c.ip_address));
      profiles_map = (await this.display_name_service.get_profiles_map(
        comment_ips,
      )) as Record<string, any>;
    }

    for (const c of comments_data) {
      const comment = VlogComment.from_dict(c);
      if (!comment) {
        continue;
      }
      const data = comment.to_dict();
      const profile = profiles_map[String(comment.vlog_id)] ?? profiles_map[String(comment.ip_address)] ?? {};

      if ("author_name" in data) {
        const stored_name = profile.display_name;
        if (stored_name) {
          data.author_name = stored_name;
        } else {
          const author_name = String(data.author_name ?? "").replace(/\./g, "");
          data.author_name = num_to_alpha_lower(author_name);
        }
      }

      data.avatar_url = profile.avatar_url || DEFAULT_AVATAR_URL;

      data.is_own =
        Boolean(normalized_ip) &&
        String(normalized_ip).trim() === String(comment.ip_address ?? "").trim();

      if (normalized_ip) {
        const liked_ips = (data.liked_ips as string[]) ?? [];
        data.is_liked = liked_ips.some((ip) => String(normalized_ip).trim() === String(ip).trim());
      }

      comments.push(data);
    }

    return [comments, total];
  }

  async get_display_name(ip_address: string): Promise<[unknown, unknown]> {
    if (!this.display_name_service) {
      return [null, null];
    }
    return this.display_name_service.get_display_name(ip_address);
  }

  async get_profile(ip_address: string): Promise<[unknown, unknown, unknown]> {
    if (!this.display_name_service) {
      return [null, DEFAULT_AVATAR_URL, null];
    }
    return this.display_name_service.get_profile(ip_address);
  }

  async add_comment(vlog_id: string, ip_address: string, text: string): Promise<string> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const author_name = `user_${normalized}`;
    const comment = new VlogComment({
      vlog_id,
      author_name,
      text,
      ip_address: normalized,
      liked_ips: [],
    });
    return this.repository.add_comment(comment);
  }

  async toggle_like(
    comment_id: string,
    ip_address: string,
  ): Promise<{ liked: boolean; like_count: number } | null> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const comment = await this.repository.find_by_id(comment_id);
    if (!comment) {
      return null;
    }

    const liked_ips: string[] = Array.isArray(comment.liked_ips) ? [...comment.liked_ips] : [];
    let liked: boolean;

    if (liked_ips.includes(normalized)) {
      liked_ips.splice(liked_ips.indexOf(normalized), 1);
      liked = false;
    } else {
      liked_ips.push(normalized);
      liked = true;
    }

    comment.liked_ips = liked_ips;
    await this.repository.update_comment(comment);
    return { liked, like_count: liked_ips.length };
  }

  async delete_comment(comment_id: string, ip_address: string): Promise<boolean | null> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const comment = await this.repository.find_by_id(comment_id);
    if (!comment) {
      return null;
    }
    if (String(comment.ip_address ?? "").trim() !== normalized) {
      return false;
    }
    await this.repository.delete_by_id(comment_id);
    return true;
  }

  async delete_all_comments(vlog_id: string, ip_address: string): Promise<number> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;
    return this.repository.delete_all_by_content_and_ip("vlog_id", vlog_id, normalized);
  }
}

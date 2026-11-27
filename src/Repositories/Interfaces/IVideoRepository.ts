import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { Video } from "@/Models/Video";

export interface IVideoRepository {
  get_video_by_id(video_id: string): Promise<MongoDocument | null>;
  get_paginated_video_list(
    page: number,
    per_page: number,
    order: unknown,
  ): Promise<[MongoDocument[], number]>;
  add_video(video: Video): Promise<string>;
  update_video(video_id: string, video: Video): Promise<boolean>;
  delete_video(video_id: string): Promise<boolean>;
  search_video_paginated(
    search_query?: string,
    tags?: string | string[] | null,
    locale?: string,
    page?: number,
    per_page?: number,
    order?: unknown,
  ): Promise<[MongoDocument[], number]>;
  get_all_tags(limit?: number): Promise<unknown[]>;
}

import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { Music } from "@/Models/Music";

export interface IMusicRepository {
  get_music_by_id(music_id: string): Promise<MongoDocument | null>;
  get_music_by_url(music_url: string): Promise<MongoDocument | null>;
  get_paginated_music_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
    category?: string,
  ): Promise<[MongoDocument[], number]>;
  get_all_categories(): Promise<unknown[]>;
  get_category_counts(): Promise<Record<string, number>>;
  add_music(music: Music): Promise<string>;
  update_music(music_id: string, music: Music): Promise<boolean>;
  delete_music(music_id: string): Promise<boolean>;
  get_total_music_count(): Promise<number>;
}

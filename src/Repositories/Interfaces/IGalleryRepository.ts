import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { Gallery } from "@/Models/Gallery";

export interface IGalleryRepository {
  get_gallery_by_id(gallery_id: string): Promise<MongoDocument | null>;
  get_paginated_gallery_list(
    page: number,
    per_page: number,
    order: unknown,
  ): Promise<[MongoDocument[], number]>;
  add_gallery(gallery: Gallery): Promise<string>;
  update_gallery(gallery_id: string, gallery: Gallery): Promise<boolean>;
  delete_gallery(gallery_id: string): Promise<boolean>;
  search_gallery_paginated(
    search_query?: string,
    tags?: string | string[] | null,
    locale?: string,
    page?: number,
    per_page?: number,
    order?: unknown,
  ): Promise<[MongoDocument[], number]>;
  get_all_tags(limit?: number): Promise<unknown[]>;
}

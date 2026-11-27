import crypto from "node:crypto";
import type { IVideoRepository } from "@/Repositories/Interfaces/IVideoRepository";
import { Video } from "@/Models/Video";
import { SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class VideoService {
  readonly repository: IVideoRepository;

  constructor(repository: IVideoRepository) {
    this.repository = repository;
  }

  async get_video_by_id(video_id: string): Promise<MongoDocument | null> {
    return this.repository.get_video_by_id(video_id);
  }

  async get_paginated_video_list(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
  ): Promise<[Video[], number]> {
    const [data, total_data] = await this.repository.get_paginated_video_list(page, per_page, order);
    return [data.map((video) => Video.from_dict(video)), total_data];
  }

  async add_video(data: MongoDocument & { video_file?: File | null }): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }

    let video_url: string | null = null;

    try {
      const video_file = data.video_file ?? null;
      delete data.video_file;

      if (video_file) {
        const buffer = Buffer.from(await video_file.arrayBuffer());
        video_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.VIDEO,
          folder: CloudinaryFolders.VIDEO,
          filename: video_file.name,
        });
      }

      data.video_url = video_url;
      const video = Video.from_dict(data);
      return this.repository.add_video(video);
    } catch (error) {
      await cleanup_uploaded_files(video_url, null);
      throw error;
    }
  }

  async update_video(
    video_id: string,
    data: MongoDocument & { video_file?: File | null },
  ): Promise<boolean> {
    const existing_video = await this.get_video_by_id(video_id);
    if (!existing_video) {
      return false;
    }

    const update_data: MongoDocument = {
      title: data.title || existing_video.title,
      description: data.description || existing_video.description,
      tags: data.tags || existing_video.tags,
    };

    let new_video_url: string | null = null;

    try {
      const video_file = data.video_file ?? null;
      delete data.video_file;

      if (video_file) {
        if (existing_video.video_url) {
          await cleanup_uploaded_files(existing_video.video_url, null);
        }

        const buffer = Buffer.from(await video_file.arrayBuffer());
        new_video_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.VIDEO,
          folder: CloudinaryFolders.VIDEO,
          filename: video_file.name,
        });

        update_data.video_url = new_video_url;
      } else {
        update_data.video_url = existing_video.video_url;
      }

      update_data.id = existing_video.id || crypto.randomUUID();

      const video = Video.from_dict(update_data);
      return this.repository.update_video(video_id, video);
    } catch (error) {
      await cleanup_uploaded_files(new_video_url, null);
      throw error;
    }
  }

  async delete_video(video_id: string): Promise<boolean> {
    const existing_video = await this.get_video_by_id(video_id);
    if (!existing_video) {
      return false;
    }

    await cleanup_uploaded_files(existing_video.video_url, null);
    return this.repository.delete_video(video_id);
  }

  async search_video_paginated(
    search_query: string,
    tags: string | string[] | null,
    locale: string,
    page: number,
    per_page: number,
    order: unknown,
  ): Promise<[Video[], number]> {
    const [results, total] = await this.repository.search_video_paginated(
      search_query,
      tags,
      locale,
      page,
      per_page,
      order,
    );
    return [results.map((result) => Video.from_dict(result)), total];
  }

  async get_all_tags(limit = 50): Promise<unknown[]> {
    return this.repository.get_all_tags(limit);
  }
}

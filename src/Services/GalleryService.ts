import crypto from "node:crypto";
import type { IGalleryRepository } from "@/Repositories/Interfaces/IGalleryRepository";
import { Gallery } from "@/Models/Gallery";
import { SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class GalleryService {
  readonly repository: IGalleryRepository;

  constructor(repository: IGalleryRepository) {
    this.repository = repository;
  }

  async get_gallery_by_id(gallery_id: string): Promise<MongoDocument | null> {
    return this.repository.get_gallery_by_id(gallery_id);
  }

  async get_paginated_gallery_list(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
  ): Promise<[Gallery[], number]> {
    const [data, total_data] = await this.repository.get_paginated_gallery_list(
      page,
      per_page,
      order,
    );
    return [data.map((gallery) => Gallery.from_dict(gallery)), total_data];
  }

  async add_gallery(data: MongoDocument & { gallery_file?: File | null }): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }

    let gallery_url: string | null = null;

    try {
      const gallery_file = data.gallery_file ?? null;
      delete data.gallery_file;

      if (gallery_file) {
        const buffer = Buffer.from(await gallery_file.arrayBuffer());
        gallery_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.IMAGE,
          folder: CloudinaryFolders.GALLERY,
          filename: gallery_file.name,
        });
      }

      data.image_url = gallery_url;
      const gallery = Gallery.from_dict(data);
      return this.repository.add_gallery(gallery);
    } catch (error) {
      await cleanup_uploaded_files(gallery_url, null);
      throw error;
    }
  }

  async update_gallery(
    gallery_id: string,
    data: MongoDocument & { gallery_file?: File | null },
  ): Promise<boolean> {
    const existing_gallery = await this.get_gallery_by_id(gallery_id);
    if (!existing_gallery) {
      return false;
    }

    const update_data: MongoDocument = {
      title: data.title || existing_gallery.title,
      description: data.description || existing_gallery.description,
      tags: data.tags || existing_gallery.tags,
    };

    let new_gallery_url: string | null = null;

    try {
      const gallery_file = data.gallery_file ?? null;
      delete data.gallery_file;

      if (gallery_file) {
        if (existing_gallery.image_url) {
          await cleanup_uploaded_files(null, existing_gallery.image_url);
        }

        const buffer = Buffer.from(await gallery_file.arrayBuffer());
        new_gallery_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.IMAGE,
          folder: CloudinaryFolders.GALLERY,
          filename: gallery_file.name,
        });

        update_data.image_url = new_gallery_url;
      } else {
        update_data.image_url = existing_gallery.image_url;
      }

      update_data.id = existing_gallery.id || crypto.randomUUID();

      const gallery = Gallery.from_dict(update_data);
      return this.repository.update_gallery(gallery_id, gallery);
    } catch (error) {
      await cleanup_uploaded_files(null, new_gallery_url);
      throw error;
    }
  }

  async delete_gallery(gallery_id: string): Promise<boolean> {
    const existing_gallery = await this.get_gallery_by_id(gallery_id);
    if (!existing_gallery) {
      return false;
    }

    await cleanup_uploaded_files(null, existing_gallery.image_url);
    return this.repository.delete_gallery(gallery_id);
  }

  async search_gallery_paginated(
    search_query: string,
    tags: string | string[] | null,
    locale: string,
    page: number,
    per_page: number,
    order: unknown,
  ): Promise<[Gallery[], number]> {
    const [results, total] = await this.repository.search_gallery_paginated(
      search_query,
      tags,
      locale,
      page,
      per_page,
      order,
    );
    return [results.map((result) => Gallery.from_dict(result)), total];
  }

  async get_all_tags(limit = 50): Promise<unknown[]> {
    return this.repository.get_all_tags(limit);
  }
}

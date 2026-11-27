import type { IVisitRepository, VisitCounts } from "@/Repositories/Interfaces/IVisitRepository";
import { SystemInfo } from "@/Models/SystemInfo";
import { SortOrder } from "@/core/configurations";
import { DISPLAY_RECORDS_DELETE_MSG } from "@/constants/messages";
import { delete_image_from_cloudinary } from "@/utils/media";
import { SITE_ADMIN, SITE_PROFESSIONAL, SITE_SOCIAL, page_site } from "@/site/constants";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class VisitService {
  readonly repository: IVisitRepository;

  constructor(repository: IVisitRepository) {
    this.repository = repository;
  }

  async get_paginated_system_info(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
    search = "",
  ): Promise<[SystemInfo[], number]> {
    const [documents, total_docs] = await this.repository.get_paginated_documents(
      page,
      per_page,
      order,
      search,
    );

    for (const doc of documents) {
      if (doc && ![SITE_PROFESSIONAL, SITE_SOCIAL, SITE_ADMIN].includes(doc.site)) {
        doc.site = page_site(doc.page);
      }
    }

    return [documents.map((doc) => new SystemInfo(doc)), total_docs];
  }

  async delete_page_system_info(records: MongoDocument[]): Promise<Record<string, unknown>> {
    try {
      for (const record of records) {
        const record_id = record._id;
        const image_url = record.image_capture;

        await this.repository.delete_system_info_by_id(String(record_id));

        if (image_url) {
          await delete_image_from_cloudinary(String(image_url));
        }
      }

      return { message: DISPLAY_RECORDS_DELETE_MSG, status: "success" };
    } catch (error) {
      return { message: String(error), status: "error" };
    }
  }

  async count_visits(where_condition: MongoDocument | null = null): Promise<VisitCounts> {
    return this.repository.count_visits(where_condition);
  }

  async delete_all_visitors(): Promise<Record<string, unknown>> {
    try {
      const image_urls = await this.repository.find_all_image_captures();
      let result: Record<string, unknown> = await this.repository.delete_all_visitors();

      if (!result || typeof result !== "object") {
        const cleared = Boolean(result);
        result = {
          status: cleared ? "success" : "error",
          message: cleared ? "All visitor records cleared." : "Failed to clear visitor records.",
        };
      }

      if (result.status === "success") {
        for (const url of image_urls) {
          if (url) {
            await delete_image_from_cloudinary(String(url));
          }
        }
      }

      return result;
    } catch (error) {
      return { status: "error", message: String(error) };
    }
  }
}

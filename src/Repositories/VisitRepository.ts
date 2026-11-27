import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type {
  DeviceSlice,
  IVisitRepository,
  VisitCounts,
} from "@/Repositories/Interfaces/IVisitRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { escapeRegex } from "@/utils/text";
import {
  PROFESSIONAL_PERSONAL_PATHS,
  SITE_PROFESSIONAL,
  SITE_SOCIAL,
  page_site,
} from "@/site/constants";

const PLATFORM_LABELS: Record<string, string> = {
  "": "Other",
  other: "Other",
  unknown: "Other",
  ios: "iOS",
  iphone: "iOS",
  ipad: "iOS",
  ipod: "iOS",
  mac: "macOS",
  macos: "macOS",
  "mac os x": "macOS",
  macintosh: "macOS",
  "chrome os": "ChromeOS",
  chromeos: "ChromeOS",
  windows: "Windows",
  android: "Android",
  linux: "Linux",
  ubuntu: "Linux",
  debian: "Linux",
  fedora: "Linux",
};

export function normalizePlatformLabel(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) {
    return "Other";
  }
  const lowered = text.toLowerCase();
  if (lowered in PLATFORM_LABELS) {
    return PLATFORM_LABELS[lowered];
  }
  if (lowered.startsWith("windows")) return "Windows";
  if (lowered.startsWith("iphone") || lowered.startsWith("ipad") || lowered.startsWith("ipod")) {
    return "iOS";
  }
  if (lowered.startsWith("mac")) return "macOS";
  if (lowered.startsWith("android")) return "Android";
  if (lowered.startsWith("chrome")) return "ChromeOS";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function parseLegacyTimestamp(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value !== "string") {
    return null;
  }
  const pattern = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) - (\d{1,2}):(\d{2})\s*(AM|PM)$/i;
  const match = value.trim().match(pattern);
  if (!match) {
    return null;
  }
  const [, month, day, year, hour, minute, meridiem] = match;
  let hours = Number.parseInt(hour, 10);
  const upper = meridiem.toUpperCase();
  if (upper === "PM" && hours !== 12) {
    hours += 12;
  }
  if (upper === "AM" && hours === 12) {
    hours = 0;
  }
  const parsed = new Date(
    Number.parseInt(year, 10),
    Number.parseInt(month, 10) - 1,
    Number.parseInt(day, 10),
    hours,
    Number.parseInt(minute, 10),
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatLegacyTimestamp(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  const year = value.getFullYear();
  let hours = value.getHours();
  const meridiem = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) {
    hours = 12;
  }
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${month}/${day}/${year} - ${String(hours).padStart(2, "0")}:${minutes} ${meridiem}`;
}

export class VisitRepository extends BaseRepository implements IVisitRepository {
  constructor() {
    super(MongoCollections.VISITORS);
  }

  _site_search_conditions(needle: string): MongoDocument[] {
    const lowered = String(needle ?? "").trim().toLowerCase();
    if (lowered === SITE_SOCIAL) {
      return [{ page: { $in: Array.from(PROFESSIONAL_PERSONAL_PATHS) } }];
    }
    if (lowered === SITE_PROFESSIONAL) {
      return [
        {
          page: { $nin: Array.from(PROFESSIONAL_PERSONAL_PATHS) },
          site: { $in: [null, SITE_PROFESSIONAL] },
        },
      ];
    }
    return [];
  }

  _build_search_query(search = ""): MongoDocument {
    const needle = String(search ?? "").trim();
    if (!needle) {
      return {};
    }
    const pattern = escapeRegex(needle);
    const searchable_fields = [
      "system",
      "device",
      "brand",
      "browser",
      "os",
      "page",
      "site",
      "ip_address",
      "city",
      "region",
      "country",
      "location",
      "timestamp",
    ];
    const conditions: MongoDocument[] = searchable_fields.map((field) => ({
      [field]: { $regex: pattern, $options: "i" },
    }));
    conditions.push(...this._site_search_conditions(needle));
    return { $or: conditions };
  }

  async _legacy_paginated_documents(
    page: number,
    per_page: number,
    order: unknown,
    search = "",
  ): Promise<[MongoDocument[], number]> {
    const all_documents = await this.find();
    const parsed_documents = all_documents.map((doc) => {
      const parsed = parseLegacyTimestamp(doc.timestamp);
      return { ...doc, timestamp: parsed };
    });

    let documents = parsed_documents.filter(
      (doc): doc is MongoDocument & { timestamp: Date } => doc.timestamp instanceof Date,
    );

    const needle = String(search ?? "").trim().toLowerCase();
    if (needle) {
      const searchable_fields = [
        "system",
        "device",
        "brand",
        "browser",
        "os",
        "page",
        "site",
        "ip_address",
        "city",
        "region",
        "country",
        "location",
      ];
      documents = documents.filter((doc) => {
        const timestampMatch = formatLegacyTimestamp(doc.timestamp).toLowerCase().includes(needle);
        const fieldMatch = searchable_fields.some((field) =>
          String(doc[field] ?? "").toLowerCase().includes(needle),
        );
        const siteMatch = needle === page_site(String(doc.page ?? ""));
        return timestampMatch || fieldMatch || siteMatch;
      });
    }

    documents.sort((a, b) => {
      const diff = a.timestamp.getTime() - b.timestamp.getTime();
      return order === SortOrder.DESC ? -diff : diff;
    });

    const start = (page - 1) * per_page;
    const end = start + per_page;
    return [documents.slice(start, end), documents.length];
  }

  async get_paginated_documents(
    page: number,
    per_page: number,
    order: unknown,
    search = "",
  ): Promise<[MongoDocument[], number]> {
    let safePage = Number.parseInt(String(page), 10);
    if (Number.isNaN(safePage) || safePage < 1) {
      safePage = 1;
    }
    let safePerPage = Number.parseInt(String(per_page), 10);
    if (Number.isNaN(safePerPage)) {
      safePerPage = 10;
    }
    safePerPage = Math.max(1, Math.min(safePerPage, 100));

    try {
      const query = this._build_search_query(search);
      const total_docs = await this.count_documents(query);
      if (!total_docs) {
        return [[], 0];
      }
      const sort_direction = order === SortOrder.DESC ? -1 : 1;
      const skip = (safePage - 1) * safePerPage;
      const docs = await this.find(query, undefined, [["_id", sort_direction]], skip, safePerPage);
      return [docs, total_docs];
    } catch {
      return this._legacy_paginated_documents(safePage, safePerPage, order, search);
    }
  }

  async get_device_breakdown(max_slices = 6): Promise<DeviceSlice[]> {
    let safeMaxSlices = Number.parseInt(String(max_slices), 10);
    if (Number.isNaN(safeMaxSlices)) {
      safeMaxSlices = 6;
    }
    safeMaxSlices = Math.max(2, safeMaxSlices);

    const platform_expression = {
      $let: {
        vars: {
          os: { $trim: { input: { $ifNull: ["$os", ""] } } },
          device: { $trim: { input: { $ifNull: ["$device", ""] } } },
        },
        in: {
          $cond: [
            { $in: [{ $toLower: "$$os" }, ["", "other", "unknown"]] },
            {
              $cond: [
                { $in: [{ $toLower: "$$device" }, ["", "other", "unknown"]] },
                "Other",
                "$$device",
              ],
            },
            "$$os",
          ],
        },
      },
    };

    const pipeline = [
      { $match: { os: { $not: { $regex: "^other$", $options: "i" } } } },
      { $group: { _id: platform_expression, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ];

    let entries: MongoDocument[] = [];
    try {
      entries = await this.aggregate(pipeline);
    } catch {
      entries = [];
    }

    const merged = new Map<string, number>();
    for (const entry of entries) {
      const label = normalizePlatformLabel(entry._id);
      let count = Number.parseInt(String(entry.count ?? 0), 10);
      if (Number.isNaN(count)) {
        count = 0;
      }
      if (count <= 0) {
        continue;
      }
      merged.set(label, (merged.get(label) ?? 0) + count);
    }

    let ordered: DeviceSlice[] = Array.from(merged.entries()).map(([label, count]) => ({
      label,
      count,
    }));
    ordered.sort((a, b) => b.count - a.count);

    if (ordered.length > safeMaxSlices) {
      let head = ordered.slice(0, safeMaxSlices - 1).filter((item) => item.label !== "Other");
      const total = ordered.reduce((sum, item) => sum + item.count, 0);
      const head_total = head.reduce((sum, item) => sum + item.count, 0);
      const remainder = total - head_total;
      if (remainder > 0) {
        head = [...head, { label: "Other", count: remainder }];
      }
      ordered = head;
    }

    return ordered;
  }

  async delete_system_info_by_id(object_id: unknown): Promise<void> {
    const resolved =
      object_id instanceof ObjectId
        ? object_id
        : new ObjectId(String(object_id));
    await this.delete_one({ _id: resolved } as MongoDocument);
  }

  async count_visits(where_condition: MongoDocument | null = null): Promise<VisitCounts> {
    const condition = where_condition ?? {};
    const other_filter = { $regex: "^other$", $options: "i" };

    const visitor_total_count = await this.count_documents({
      ...condition,
      os: { $not: other_filter },
    });
    const bot_total_count = await this.count_documents({
      ...condition,
      os: other_filter,
    });

    return { visitor_total_count, bot_total_count };
  }

  async delete_all_visitors(): Promise<MongoDocument> {
    try {
      const result = await this.delete_many({});
      const deleted_count = Number(result.deletedCount ?? 0);
      return {
        status: "success",
        message: `Deleted ${deleted_count} visitor record(s).`,
        deleted_count,
      };
    } catch (error) {
      return { status: "error", message: String(error) };
    }
  }

  async get_visit_type_counts(): Promise<VisitCounts> {
    try {
      const pipeline = [
        {
          $group: {
            _id: {
              $cond: [{ $eq: [{ $toLower: "$os" }, "other"] }, "bot", "visitor"],
            },
            count: { $sum: 1 },
          },
        },
      ];
      const agg = await this.aggregate(pipeline);
      const counts: VisitCounts = { visitor_total_count: 0, bot_total_count: 0 };
      for (const entry of agg) {
        if (entry._id === "bot") {
          counts.bot_total_count = Number(entry.count ?? 0);
        } else {
          counts.visitor_total_count = Number(entry.count ?? 0);
        }
      }
      return counts;
    } catch {
      return this.count_visits();
    }
  }

  async find_all_image_captures(): Promise<unknown[]> {
    const docs = await this.find({}, { image_capture: 1 });
    return docs.filter((doc) => doc.image_capture).map((doc) => doc.image_capture);
  }
}

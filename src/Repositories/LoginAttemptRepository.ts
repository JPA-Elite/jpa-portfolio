import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { ILoginAttemptRepository } from "@/Repositories/Interfaces/ILoginAttemptRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { escapeRegex } from "@/utils/text";
import { deviceFamily, osFamily } from "@/utils/userAgent";

export const MAX_ATTEMPTS = 3;
export const LOCKOUT_HOURS = 1;

export type RequestContext = {
  ip?: string;
  user_agent?: string;
};

export class LoginAttemptRepository extends BaseRepository implements ILoginAttemptRepository {
  private readonly ctx: RequestContext;

  constructor(ctx: RequestContext = {}) {
    super(MongoCollections.LOGIN_ATTEMPTS);
    this.ctx = ctx;
  }

  _get_client_ip(): string {
    return (this.ctx.ip || "").trim() || "unknown_ip";
  }

  _get_client_device(): string {
    const user_agent_string = this.ctx.user_agent || "";
    if (!user_agent_string) {
      return "Unknown";
    }
    const family = deviceFamily(user_agent_string).trim();
    if (family && !["other", "unknown", "spider"].includes(family.toLowerCase())) {
      return family;
    }
    const os_family = osFamily(user_agent_string).trim();
    return os_family || "Unknown";
  }

  async get_attempt_info(): Promise<MongoDocument> {
    const client_ip = this._get_client_ip();
    let data = await this.find_one({ _id: client_ip });

    if (!data) {
      data = {
        _id: client_ip,
        attempts: 0,
        lockout_until: null,
        device: this._get_client_device(),
      };
      await this.insert_one(data);
    }
    return data;
  }

  async update_attempt(success = false): Promise<MongoDocument> {
    const now = new Date();
    const client_ip = this._get_client_ip();
    const attempt = await this.get_attempt_info();

    let update_data: MongoDocument;

    if (success) {
      update_data = { attempts: 0, lockout_until: null, device: this._get_client_device() };
    } else {
      const attempts = Number(attempt.attempts ?? 0) + 1;
      let lockout_until = attempt.lockout_until ?? null;

      if (attempts >= MAX_ATTEMPTS) {
        const lockout = new Date(now.getTime());
        lockout.setMilliseconds(0);
        lockout.setHours(lockout.getHours() + LOCKOUT_HOURS);
        lockout_until = lockout;
      }

      update_data = { attempts, lockout_until, device: this._get_client_device() };
    }

    await this.update_one({ _id: client_ip }, { $set: update_data }, true);

    return update_data;
  }

  async get_login_attempt_by_id(login_attempt_id: string): Promise<MongoDocument | null> {
    const query: MongoDocument = ObjectId.isValid(login_attempt_id)
      ? { _id: new ObjectId(login_attempt_id) }
      : { _id: login_attempt_id };

    return this.find_one(query);
  }

  async get_paginated_login_attempt_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
  ): Promise<[MongoDocument[], number]> {
    const sort_order = order === SortOrder.DESC ? -1 : 1;
    let query: MongoDocument = {};

    if (search_query) {
      const escaped = escapeRegex(search_query.trim());
      const or_filters: MongoDocument[] = [
        { _id: { $regex: escaped, $options: "i" } },
        { device: { $regex: escaped, $options: "i" } },
      ];
      if (/^\d+$/.test(search_query.trim())) {
        or_filters.push({ attempts: Number.parseInt(search_query.trim(), 10) });
      }
      query = { $or: or_filters };
    }

    const data = await this.find(
      query,
      undefined,
      [["_id", sort_order]],
      (page - 1) * per_page,
      per_page,
    );

    const total_data = await this.count_documents(query);

    return [data, total_data];
  }

  async delete_login_attempt(login_attempt_id: string): Promise<boolean> {
    const query: MongoDocument = ObjectId.isValid(login_attempt_id)
      ? { _id: new ObjectId(login_attempt_id) }
      : { _id: login_attempt_id };

    const result = await this.delete_one(query);
    return result.deletedCount > 0;
  }
}

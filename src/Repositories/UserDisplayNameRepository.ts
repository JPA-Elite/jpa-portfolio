import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IUserDisplayNameRepository } from "@/Repositories/Interfaces/IUserDisplayNameRepository";
import { MongoCollections } from "@/constants/db_collections";

export class UserDisplayNameRepository
  extends BaseRepository
  implements IUserDisplayNameRepository
{
  constructor() {
    super(MongoCollections.USER_NAMES);
  }

  async find_by_ip(ip_address: string): Promise<MongoDocument | null> {
    return this.find_one({ ip_address });
  }

  async find_display_names_by_ips(ip_addresses: string[]): Promise<Record<string, unknown>> {
    if (!ip_addresses.length) {
      return {};
    }

    const docs = await this.find(
      { ip_address: { $in: ip_addresses } } as MongoDocument,
      { ip_address: 1, display_name: 1 },
    );

    const result: Record<string, unknown> = {};
    for (const doc of docs) {
      if (doc.display_name) {
        result[String(doc.ip_address)] = doc.display_name;
      }
    }
    return result;
  }

  async find_profiles_by_ips(ip_addresses: string[]): Promise<Record<string, unknown>> {
    if (!ip_addresses.length) {
      return {};
    }

    const docs = await this.find(
      { ip_address: { $in: ip_addresses } } as MongoDocument,
      { ip_address: 1, display_name: 1, avatar_url: 1 },
    );

    const result: Record<string, unknown> = {};
    for (const doc of docs) {
      result[String(doc.ip_address)] = {
        display_name: doc.display_name ?? null,
        avatar_url: doc.avatar_url ?? null,
      };
    }
    return result;
  }

  async upsert_display_name(
    ip_address: string,
    display_name: string,
    change_count: number,
    changed_date: string,
  ): Promise<unknown> {
    return this.update_one(
      { ip_address },
      {
        $set: {
          ip_address,
          display_name,
          change_count,
          changed_date,
        },
      },
      true,
    );
  }

  async upsert_avatar(
    ip_address: string,
    avatar_url: string | null,
    change_count: number,
    changed_date: string,
  ): Promise<unknown> {
    return this.update_one(
      { ip_address },
      {
        $set: {
          ip_address,
          avatar_url,
          avatar_change_count: change_count,
          avatar_changed_date: changed_date,
        },
      },
      true,
    );
  }
}

import type { MongoDocument } from "@/Repositories/BaseRepository";

export interface IUserDisplayNameRepository {
  find_by_ip(ip_address: string): Promise<MongoDocument | null>;
  find_display_names_by_ips(ip_addresses: string[]): Promise<Record<string, unknown>>;
  find_profiles_by_ips(ip_addresses: string[]): Promise<Record<string, unknown>>;
  upsert_display_name(
    ip_address: string,
    display_name: string,
    change_count: number,
    changed_date: string,
  ): Promise<unknown>;
  upsert_avatar(
    ip_address: string,
    avatar_url: string | null,
    change_count: number,
    changed_date: string,
  ): Promise<unknown>;
}

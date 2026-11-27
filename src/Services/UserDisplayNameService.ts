import { UserDisplayName } from "@/Models/UserDisplayName";
import type { IUserDisplayNameRepository } from "@/Repositories/Interfaces/IUserDisplayNameRepository";
import type { MongoDocument } from "@/Repositories/BaseRepository";

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export class UserDisplayNameService {
  static readonly DAILY_NAME_CHANGE_LIMIT = 20;
  static readonly DAILY_AVATAR_CHANGE_LIMIT = 20;
  static readonly MAX_NAME_LENGTH = 30;

  readonly repository: IUserDisplayNameRepository;

  constructor(repository: IUserDisplayNameRepository) {
    this.repository = repository;
  }

  _normalize_record(record: unknown): MongoDocument | null {
    if (!record || typeof record !== "object") {
      return record as null;
    }
    return UserDisplayName.from_dict(record as MongoDocument).to_dict();
  }

  _normalize_ip(ip_address: string | null | undefined): string {
    if (!ip_address) {
      return ip_address ?? "";
    }
    if (ip_address.includes(",")) {
      return ip_address.split(",")[0].trim();
    }
    return ip_address.trim();
  }

  async get_display_name(ip_address: string): Promise<[unknown, number]> {
    const normalized = this._normalize_ip(ip_address);
    const record = this._normalize_record(await this.repository.find_by_ip(normalized));
    if (!record) {
      return [null, UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT];
    }
    return [record.display_name ?? null, this._remaining_changes(record)];
  }

  async get_profile(ip_address: string): Promise<[unknown, unknown, number]> {
    const normalized = this._normalize_ip(ip_address);
    const record = this._normalize_record(await this.repository.find_by_ip(normalized));
    if (!record) {
      return [null, null, UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT];
    }
    return [
      record.display_name ?? null,
      record.avatar_url ?? null,
      this._remaining_changes(record),
    ];
  }

  async get_display_names_map(ip_addresses: string[] | null | undefined): Promise<Record<string, unknown>> {
    const normalized = (ip_addresses ?? [])
      .filter((ip): ip is string => Boolean(ip && ip.trim()))
      .map((ip) => ip.trim());
    if (!normalized.length) {
      return {};
    }
    return this.repository.find_display_names_by_ips(normalized);
  }

  async get_profiles_map(ip_addresses: string[] | null | undefined): Promise<Record<string, unknown>> {
    const normalized = (ip_addresses ?? [])
      .filter((ip): ip is string => Boolean(ip && ip.trim()))
      .map((ip) => ip.trim());
    if (!normalized.length) {
      return {};
    }
    return this.repository.find_profiles_by_ips(normalized);
  }

  async save_display_name(
    ip_address: string,
    display_name: string,
  ): Promise<[string | null, number]> {
    const normalized = this._normalize_ip(ip_address);
    const cleaned = display_name.trim().slice(0, UserDisplayNameService.MAX_NAME_LENGTH);
    const today = todayIso();
    const record = this._normalize_record(await this.repository.find_by_ip(normalized));

    if (!record) {
      await this.repository.upsert_display_name(normalized, cleaned, 1, today);
      return [cleaned, UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT - 1];
    }

    if (record.display_name === cleaned) {
      return [cleaned, this._remaining_changes(record)];
    }

    if (record.changed_date !== today) {
      await this.repository.upsert_display_name(normalized, cleaned, 1, today);
      return [cleaned, UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT - 1];
    }

    let change_count = Number(record.change_count ?? 0);
    if (change_count >= UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT) {
      return [null, 0];
    }

    change_count += 1;
    await this.repository.upsert_display_name(normalized, cleaned, change_count, today);
    return [cleaned, UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT - change_count];
  }

  async get_avatar_status(ip_address: string): Promise<[unknown, number]> {
    const normalized = this._normalize_ip(ip_address);
    const record = this._normalize_record(await this.repository.find_by_ip(normalized));
    if (!record) {
      return [null, UserDisplayNameService.DAILY_AVATAR_CHANGE_LIMIT];
    }
    return [record.avatar_url ?? null, this._remaining_avatar_changes(record)];
  }

  async save_avatar(
    ip_address: string,
    avatar_url: string | null,
  ): Promise<[string | null, string | null]> {
    const normalized = this._normalize_ip(ip_address);
    const record = this._normalize_record(await this.repository.find_by_ip(normalized));
    const previous_url = record ? ((record.avatar_url ?? null) as string | null) : null;
    const today = todayIso();

    if (previous_url === avatar_url) {
      return [avatar_url, previous_url];
    }

    if (!record) {
      await this.repository.upsert_avatar(normalized, avatar_url, 1, today);
      return [avatar_url, null];
    }

    if (record.avatar_changed_date !== today) {
      await this.repository.upsert_avatar(normalized, avatar_url, 1, today);
      return [avatar_url, previous_url];
    }

    let change_count = Number(record.avatar_change_count ?? 0);
    if (change_count >= UserDisplayNameService.DAILY_AVATAR_CHANGE_LIMIT) {
      return [null, previous_url];
    }

    change_count += 1;
    await this.repository.upsert_avatar(normalized, avatar_url, change_count, today);
    return [avatar_url, previous_url];
  }

  _remaining_avatar_changes(record: MongoDocument): number {
    if (record.avatar_changed_date !== todayIso()) {
      return UserDisplayNameService.DAILY_AVATAR_CHANGE_LIMIT;
    }
    return Math.max(
      0,
      UserDisplayNameService.DAILY_AVATAR_CHANGE_LIMIT - Number(record.avatar_change_count ?? 0),
    );
  }

  _remaining_changes(record: MongoDocument): number {
    if (record.changed_date !== todayIso()) {
      return UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT;
    }
    return Math.max(
      0,
      UserDisplayNameService.DAILY_NAME_CHANGE_LIMIT - Number(record.change_count ?? 0),
    );
  }
}

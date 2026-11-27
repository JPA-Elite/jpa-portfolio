import type { MongoDocument } from "@/Repositories/BaseRepository";

export interface ILoginAttemptRepository {
  _get_client_ip(): string;
  get_attempt_info(): Promise<MongoDocument>;
  update_attempt(success?: boolean): Promise<MongoDocument>;
  get_login_attempt_by_id(login_attempt_id: string): Promise<MongoDocument | null>;
  get_paginated_login_attempt_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
  ): Promise<[MongoDocument[], number]>;
  delete_login_attempt(login_attempt_id: string): Promise<boolean>;
}

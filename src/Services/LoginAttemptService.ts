import type { ILoginAttemptRepository } from "@/Repositories/Interfaces/ILoginAttemptRepository";
import { LoginAttempt } from "@/Models/LoginAttempt";
import { formatDateTimePH, parseDateValue, toPhilippines } from "@/utils/datetime";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class LoginAttemptService {
  readonly repository: ILoginAttemptRepository;

  constructor(repository: ILoginAttemptRepository) {
    this.repository = repository;
  }

  async get_login_attempt_by_id(login_attempt_id: string): Promise<MongoDocument | null> {
    return this.repository.get_login_attempt_by_id(login_attempt_id);
  }

  async get_paginated_login_attempt_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
  ): Promise<[LoginAttempt[], number]> {
    const [data, total_data] = await this.repository.get_paginated_login_attempt_list(
      page,
      per_page,
      order,
      search_query,
    );

    const system_info_list: LoginAttempt[] = data.map((login_attempt) => {
      const lockout_value = login_attempt.lockout_until;

      if (lockout_value) {
        try {
          const parsed = parseDateValue(lockout_value);
          if (!parsed) {
            throw new TypeError(`Unsupported type: ${typeof lockout_value}`);
          }
          const ph_dt = toPhilippines(parsed);
          login_attempt.lockout_until = ph_dt ? formatDateTimePH(ph_dt) : login_attempt.lockout_until;
        } catch {
          login_attempt.lockout_until = login_attempt.lockout_until;
        }
      }

      return LoginAttempt.from_dict(login_attempt);
    });

    return [system_info_list, total_data];
  }

  async delete_login_attempt(login_attempt_id: string): Promise<boolean> {
    const existing_login_attempt = await this.get_login_attempt_by_id(login_attempt_id);
    if (!existing_login_attempt) {
      return false;
    }
    return this.repository.delete_login_attempt(login_attempt_id);
  }
}

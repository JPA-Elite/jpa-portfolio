import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { IAuthRepository } from "@/Repositories/Interfaces/IAuthRepository";
import type { ILoginAttemptRepository } from "@/Repositories/Interfaces/ILoginAttemptRepository";

const cache_store = vi.hoisted(() => ({
  delete: vi.fn(),
}));

vi.mock("@/lib/cache", () => ({
  cache: {
    delete: cache_store.delete,
    get: vi.fn(),
    set: vi.fn(),
  },
}));

import {
  INVALID_USE_OR_PASS_ERROR,
  LOGIN_ATTEMPT_LOCKED_MSG,
  LOGIN_SUCCESS_MSG,
  MANY_FAILED_ATTEMPTS_ERROR,
  PROFILE_UPDATE_MSG,
  USER_NAME_REQUIRED_ERROR,
  USER_NOT_FOUND_ERROR,
  UNAUTHORIZED_ACCESS_ERROR,
} from "@/constants/messages";
import { MAX_ATTEMPTS } from "@/Repositories/LoginAttemptRepository";
import { AuthService } from "@/Services/AuthService";
import { generate_password_hash } from "@/utils/password";

class FakeAuthRepository implements IAuthRepository {
  user: MongoDocument | null = null;
  updates: Array<{ id: string; data: MongoDocument }> = [];

  async find_by_username(username: string): Promise<MongoDocument | null> {
    if (!this.user || this.user.username !== username) {
      return null;
    }
    return { ...this.user };
  }

  async find_by_id(id: string): Promise<MongoDocument | null> {
    if (!this.user || String(this.user._id) !== id) {
      return null;
    }
    return { ...this.user };
  }

  async update_user(id: string, data: MongoDocument): Promise<unknown> {
    this.updates.push({ id, data });
    return {};
  }

  async get_face_records(): Promise<MongoDocument> {
    return {};
  }

  async update_face_reference(): Promise<boolean> {
    return true;
  }

  async update_face_verified(): Promise<boolean> {
    return true;
  }

  async get_user_email(): Promise<string> {
    return "";
  }
}

class FakeLoginAttemptRepository implements ILoginAttemptRepository {
  info: MongoDocument = { attempts: 0, lockout_until: null };
  next_update: MongoDocument | null = null;
  calls: boolean[] = [];

  _get_client_ip(): string {
    return "127.0.0.1";
  }

  async get_attempt_info(): Promise<MongoDocument> {
    return { ...this.info };
  }

  async update_attempt(success = false): Promise<MongoDocument> {
    this.calls.push(success);
    if (this.next_update) {
      return this.next_update;
    }
    if (success) {
      return { attempts: 0, lockout_until: null };
    }
    const attempts = Number(this.info.attempts ?? 0) + 1;
    return { attempts, lockout_until: null };
  }

  async get_login_attempt_by_id(): Promise<MongoDocument | null> {
    return null;
  }

  async get_paginated_login_attempt_list(): Promise<[MongoDocument[], number]> {
    return [[], 0];
  }

  async delete_login_attempt(): Promise<boolean> {
    return false;
  }
}

function build_service(): {
  service: AuthService;
  repository: FakeAuthRepository;
  attempts: FakeLoginAttemptRepository;
} {
  const repository = new FakeAuthRepository();
  const attempts = new FakeLoginAttemptRepository();

  return { service: new AuthService(repository, attempts), repository, attempts };
}

describe("AuthService.authenticate_admin", () => {
  beforeEach(() => {
    cache_store.delete.mockClear();
  });

  it("blocks logins during an active lockout", async () => {
    const { service, attempts } = build_service();
    attempts.info = {
      attempts: MAX_ATTEMPTS,
      lockout_until: new Date(Date.now() + 10 * 60 * 1000 + 1000),
    };

    const outcome = await service.authenticate_admin("admin", "secret");

    expect(outcome.locked).toBe(true);
    expect(outcome.user).toBeNull();
    expect(outcome.message).toBe(LOGIN_ATTEMPT_LOCKED_MSG.replace("{minutes}", "10"));
  });

  it("records a failed attempt for unknown usernames", async () => {
    const { service, attempts } = build_service();

    const outcome = await service.authenticate_admin("ghost", "secret");

    expect(outcome.user).toBeNull();
    expect(outcome.locked).toBe(false);
    expect(outcome.message).toBe(INVALID_USE_OR_PASS_ERROR.replace("{attempts}", "2"));
    expect(attempts.calls).toEqual([false]);
  });

  it("signs in with the correct password", async () => {
    const { service, repository, attempts } = build_service();
    repository.user = {
      _id: "user-1",
      username: "admin",
      password: generate_password_hash("secret", 1000),
    };

    const outcome = await service.authenticate_admin("admin", "secret");

    expect(outcome.message).toBe(LOGIN_SUCCESS_MSG);
    expect(outcome.locked).toBe(false);
    expect(outcome.user?.username).toBe("admin");
    expect(attempts.calls).toEqual([true]);
  });

  it("reports the remaining attempts after a wrong password", async () => {
    const { service, repository } = build_service();
    repository.user = {
      _id: "user-1",
      username: "admin",
      password: generate_password_hash("secret", 1000),
    };

    const outcome = await service.authenticate_admin("admin", "wrong");

    expect(outcome.user).toBeNull();
    expect(outcome.locked).toBe(false);
    expect(outcome.message).toBe(
      INVALID_USE_OR_PASS_ERROR.replace("{attempts}", String(MAX_ATTEMPTS - 1)),
    );
  });

  it("reports the lockout once attempts are exhausted", async () => {
    const { service, repository, attempts } = build_service();
    repository.user = {
      _id: "user-1",
      username: "admin",
      password: generate_password_hash("secret", 1000),
    };
    attempts.next_update = { attempts: MAX_ATTEMPTS, lockout_until: new Date() };

    const outcome = await service.authenticate_admin("admin", "wrong");

    expect(outcome.locked).toBe(true);
    expect(outcome.message).toBe(MANY_FAILED_ATTEMPTS_ERROR);
  });
});

describe("AuthService.update_profile", () => {
  beforeEach(() => {
    cache_store.delete.mockClear();
  });

  it("rejects missing sessions, users and usernames", async () => {
    const { service, repository } = build_service();

    expect(
      await service.update_profile({ user_id: null, username: "admin", password: "" }),
    ).toMatchObject({ status: "error", status_code: 401, message: UNAUTHORIZED_ACCESS_ERROR });

    expect(
      await service.update_profile({ user_id: "user-1", username: "admin", password: "" }),
    ).toMatchObject({ status: "error", status_code: 404, message: USER_NOT_FOUND_ERROR });

    repository.user = { _id: "user-1", username: "admin" };
    expect(
      await service.update_profile({ user_id: "user-1", username: "  ", password: "" }),
    ).toMatchObject({ status: "error", status_code: 400, message: USER_NAME_REQUIRED_ERROR });
  });

  it("updates the username and clears the admin page cache", async () => {
    const { service, repository } = build_service();
    repository.user = { _id: "user-1", username: "admin" };

    const result = await service.update_profile({
      user_id: "user-1",
      username: "  super-admin  ",
      password: "",
    });

    expect(result.status).toBe("ok");
    expect(result.message).toBe(PROFILE_UPDATE_MSG);
    expect(repository.updates).toEqual([{ id: "user-1", data: { username: "super-admin" } }]);
    expect(cache_store.delete).toHaveBeenCalledTimes(8);
  });

  it("hashes a new password when one is supplied", async () => {
    const { service, repository } = build_service();
    repository.user = { _id: "user-1", username: "admin" };

    await service.update_profile({ user_id: "user-1", username: "admin", password: "new-secret" });

    const update = repository.updates[0].data;
    expect(update.username).toBe("admin");
    expect(String(update.password).startsWith("pbkdf2:sha256:")).toBe(true);
  });
});

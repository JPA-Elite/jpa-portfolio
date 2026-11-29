import { cache } from "@/lib/cache";
import { check_password_hash, generate_password_hash } from "@/utils/password";
import type { IAuthRepository } from "@/Repositories/Interfaces/IAuthRepository";
import type { ILoginAttemptRepository } from "@/Repositories/Interfaces/ILoginAttemptRepository";
import { MAX_ATTEMPTS } from "@/Repositories/LoginAttemptRepository";
import {
  INVALID_USE_OR_PASS_ERROR,
  LOGIN_ATTEMPT_LOCKED_MSG,
  LOGIN_SUCCESS_MSG,
  MANY_FAILED_ATTEMPTS_ERROR,
  PROFILE_UPDATE_MSG,
  UNAUTHORIZED_ACCESS_ERROR,
  USER_NAME_REQUIRED_ERROR,
  USER_NOT_FOUND_ERROR,
} from "@/constants/messages";
import { CloudinaryFolders, CloudinaryResourceType } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export type AuthResult = {
  user: MongoDocument | null;
  message: string;
  locked: boolean;
};

export type ProfileUpdateResult = {
  status: "ok" | "error";
  status_code: number;
  message: string;
  username?: string | null;
  profile_image?: string | null;
};

export class AuthService {
  readonly repository: IAuthRepository;
  readonly login_attempt_repo: ILoginAttemptRepository;

  constructor(repository: IAuthRepository, attempt_repository: ILoginAttemptRepository) {
    this.repository = repository;
    this.login_attempt_repo = attempt_repository;
  }

  async authenticate_admin(username: string, password: string): Promise<AuthResult> {
    const attempt_info = await this.login_attempt_repo.get_attempt_info();
    const now = new Date();

    if (attempt_info && attempt_info.lockout_until) {
      const lockout_until = new Date(attempt_info.lockout_until);
      if (!Number.isNaN(lockout_until.getTime()) && now < lockout_until) {
        const remaining = Math.floor((lockout_until.getTime() - now.getTime()) / 60000);
        return {
          user: null,
          message: LOGIN_ATTEMPT_LOCKED_MSG.replace("{minutes}", String(remaining)),
          locked: true,
        };
      }
    }

    const user = await this.repository.find_by_username(username);
    if (!user) {
      await this.login_attempt_repo.update_attempt(false);
      const remaining = MAX_ATTEMPTS - (Number(attempt_info.attempts ?? 0) + 1);
      return {
        user: null,
        message: INVALID_USE_OR_PASS_ERROR.replace("{attempts}", String(remaining)),
        locked: false,
      };
    }

    if (check_password_hash(String(user.password ?? ""), password)) {
      await this.login_attempt_repo.update_attempt(true);
      return { user, message: LOGIN_SUCCESS_MSG, locked: false };
    }

    const updated = await this.login_attempt_repo.update_attempt(false);
    if (updated.lockout_until) {
      return { user: null, message: MANY_FAILED_ATTEMPTS_ERROR, locked: true };
    }
    const remaining = MAX_ATTEMPTS - Number(updated.attempts ?? 0);
    return {
      user: null,
      message: INVALID_USE_OR_PASS_ERROR.replace("{attempts}", String(remaining)),
      locked: false,
    };
  }

  async update_profile(params: {
    user_id: string | null | undefined;
    username: string | null | undefined;
    password: string | null | undefined;
    profile_image_file?: File | null;
    existing_profile_image?: string | null;
  }): Promise<ProfileUpdateResult> {
    if (!params.user_id) {
      return {
        status: "error",
        status_code: 401,
        message: UNAUTHORIZED_ACCESS_ERROR,
      };
    }

    const username = String(params.username ?? "").trim();
    const password = String(params.password ?? "").trim();

    const user = await this.repository.find_by_id(params.user_id);
    if (!user) {
      return { status: "error", status_code: 404, message: USER_NOT_FOUND_ERROR };
    }

    if (!username) {
      return { status: "error", status_code: 400, message: USER_NAME_REQUIRED_ERROR };
    }

    const update_data: MongoDocument = { username };
    if (password) {
      update_data.password = generate_password_hash(password);
    }

    let new_profile_image: string | null = null;
    const existing_profile_image = params.existing_profile_image ?? user.profile_image ?? null;

    try {
      if (params.profile_image_file) {
        const buffer = Buffer.from(await params.profile_image_file.arrayBuffer());
        new_profile_image = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.IMAGE,
          folder: CloudinaryFolders.AVATARS,
          filename: params.profile_image_file.name,
        });
        if (new_profile_image) {
          update_data.profile_image = new_profile_image;
        }
      }

      await this.repository.update_user(params.user_id, update_data);
    } catch (error) {
      await cleanup_uploaded_files(null, new_profile_image);
      return {
        status: "error",
        status_code: 500,
        message: `Failed to update profile image: ${error}`,
      };
    }

    if (
      new_profile_image &&
      existing_profile_image &&
      String(existing_profile_image).startsWith("http")
    ) {
      await cleanup_uploaded_files(null, existing_profile_image);
    }

    AuthService._clear_admin_page_cache();

    return {
      status: "ok",
      status_code: 200,
      message: PROFILE_UPDATE_MSG,
      username: update_data.username ?? null,
      profile_image: new_profile_image ?? existing_profile_image ?? null,
    };
  }

  async get_face_records(user_id: string): Promise<MongoDocument> {
    return this.repository.get_face_records(String(user_id));
  }

  async save_face_reference(
    user_id: string,
    face_crop_b64: string,
    registered_at: string,
  ): Promise<boolean> {
    return this.repository.update_face_reference(String(user_id), face_crop_b64, registered_at);
  }

  async mark_face_verified(user_id: string, verified_at: string, distance: number): Promise<boolean> {
    return this.repository.update_face_verified(String(user_id), verified_at, distance);
  }

  async get_user_email(user_id: string): Promise<string> {
    return this.repository.get_user_email(String(user_id));
  }

  async update_user_email(user_id: string, email: string): Promise<unknown> {
    return this.repository.update_user(String(user_id), { email });
  }

  static _clear_admin_page_cache(): void {
    for (const key of [
      "admin_page_dashboard",
      "admin_page_gallery",
      "admin_page_video",
      "admin_page_music",
      "admin_page_key_projects",
      "admin_page_company_roadmaps",
      "admin_page_settings",
      "admin_page_login_attempts",
    ]) {
      try {
        cache.delete(key);
      } catch {
        continue;
      }
    }
  }
}

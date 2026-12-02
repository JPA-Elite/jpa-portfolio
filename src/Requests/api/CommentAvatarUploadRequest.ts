import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { HTTPMethod, HTTPStatus } from "@/core/configurations";

export const MAX_RAW_AVATAR_BYTES = 20 * 1024 * 1024;
export const ALLOWED_AVATAR_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export class CommentAvatarUploadRequest extends BaseRequest {
  validated(_route?: string): ValidatedResult {
    if (this.ctx.method !== HTTPMethod.POST) {
      return this._invalid({ _global: "Method not allowed." }, HTTPStatus.METHOD_NOT_ALLOWED);
    }

    const ip_address = this._client_ip();
    const avatar_file = this._get_file("avatar_file");

    if (!avatar_file || !avatar_file.name) {
      this._errors.avatar = "Avatar file is required.";
      return this._invalid(this._errors);
    }

    const extension = avatar_file.name.includes(".")
      ? avatar_file.name.split(".").pop()!.toLowerCase()
      : "";
    if (!ALLOWED_AVATAR_EXTENSIONS.has(extension)) {
      this._errors.avatar = "Unsupported image type. Use PNG, JPG, WEBP, or GIF.";
      return this._invalid(this._errors);
    }

    if (avatar_file.size > MAX_RAW_AVATAR_BYTES) {
      this._errors.avatar = "Image file is too large to upload. Maximum size is 20MB.";
      return this._invalid(this._errors);
    }

    return this._success_response({ ip_address, avatar_file });
  }
}

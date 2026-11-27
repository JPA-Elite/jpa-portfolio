import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { HTTPMethod } from "@/core/configurations";
import { PRESET_AVATARS } from "@/constants/avatars";

export class CommentAvatarRequest extends BaseRequest {
  validated(_route?: string): ValidatedResult {
    const ip_address = this._client_ip();

    if (this.ctx.method === HTTPMethod.GET || this.ctx.method === HTTPMethod.DELETE) {
      return this._success_response({ ip_address });
    }

    if (this.ctx.method !== HTTPMethod.POST) {
      return this._success_response({ ip_address });
    }

    const data = this.ctx.json ?? {};
    const avatar_url = String(data.avatar_url ?? "").trim();

    if (!this._require("avatar_url", avatar_url)) {
      return this._invalid(this._errors);
    }

    if (!PRESET_AVATARS.includes(avatar_url)) {
      this._errors.avatar_url = "Invalid avatar selection.";
      return this._invalid(this._errors);
    }

    return this._success_response({ ip_address, avatar_url });
  }
}

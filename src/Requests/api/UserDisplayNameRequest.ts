import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { UserDisplayNameService } from "@/Services/UserDisplayNameService";
import { HTTPMethod } from "@/core/configurations";

export class UserDisplayNameRequest extends BaseRequest {
  validated(_route?: string): ValidatedResult {
    const ip_address = this._client_ip();

    if (this.ctx.method === HTTPMethod.GET) {
      return this._success_response({ ip_address });
    }

    const data = this.ctx.json ?? {};
    const display_name = String(data.display_name ?? "").trim();

    if (!this._require("display_name", display_name)) {
      return this._invalid(this._errors);
    }

    if (display_name.length > UserDisplayNameService.MAX_NAME_LENGTH) {
      this._errors.display_name = `Display name must be ${UserDisplayNameService.MAX_NAME_LENGTH} characters or fewer.`;
      return this._invalid(this._errors);
    }

    return this._success_response({ ip_address, display_name });
  }
}

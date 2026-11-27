import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class AuthRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("update") && route.includes("profile")) {
      return this._validate_update_profile();
    }

    return this._unknown_route();
  }

  _validate_update_profile(): ValidatedResult {
    return this._success_response({});
  }
}

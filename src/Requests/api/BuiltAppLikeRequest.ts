import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class BuiltAppLikeRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("counts")) {
      return this._validate_counts();
    }
    if (route.includes("toggle") || route.includes("vote")) {
      return this._validate_toggle();
    }

    return this._unknown_route();
  }

  _validate_counts(): ValidatedResult {
    const client_ip = this._client_ip();
    const app_id = String(this._get_args("app_id", "")).trim();
    return this._success_response({ app_id, client_ip });
  }

  _validate_toggle(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const app_id = data.app_id;
    const is_like = data.is_like ?? true;
    const client_ip = this._client_ip();

    if (!this._require("app_id", app_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({
      app_id,
      is_like: this._parse_bool(is_like, true),
      client_ip,
    });
  }
}

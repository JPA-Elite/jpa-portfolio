import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class VlogLikeRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("count") && route.includes("batch")) {
      return this._validate_counts_batch();
    }
    if (route.includes("count")) {
      return this._validate_counts();
    }
    if (route.includes("add")) {
      return this._validate_toggle();
    }

    return this._unknown_route();
  }

  _validate_counts(): ValidatedResult {
    const client_ip = this._client_ip();
    const vlog_id = String(this._get_args("vlog_id", "")).trim();
    return this._success_response({ vlog_id, client_ip });
  }

  _validate_counts_batch(): ValidatedResult {
    const client_ip = this._client_ip();
    const raw_vlog_ids = String(this._get_args("vlog_ids", "")).trim();

    const vlog_ids: string[] = [];
    for (const vlog_id of raw_vlog_ids.split(",")) {
      const normalized = vlog_id.trim();
      if (normalized && !vlog_ids.includes(normalized)) {
        vlog_ids.push(normalized);
      }
    }

    return this._success_response({ vlog_ids: vlog_ids.slice(0, 50), client_ip });
  }

  _validate_toggle(): ValidatedResult {
    const vlog_id = this._get_form("vlog_id");
    const client_ip = this._client_ip();

    if (!this._require("vlog_id", vlog_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({ vlog_id: this._json_parse(vlog_id), client_ip });
  }
}

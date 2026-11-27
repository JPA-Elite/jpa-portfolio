import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class GalleryLikeRequest extends BaseRequest {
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
    const gallery_id = String(this._get_args("gallery_id", "")).trim();
    return this._success_response({ gallery_id, client_ip });
  }

  _validate_counts_batch(): ValidatedResult {
    const client_ip = this._client_ip();
    const raw_gallery_ids = String(this._get_args("gallery_ids", "")).trim();

    const gallery_ids: string[] = [];
    for (const gallery_id of raw_gallery_ids.split(",")) {
      const normalized = gallery_id.trim();
      if (normalized && !gallery_ids.includes(normalized)) {
        gallery_ids.push(normalized);
      }
    }

    return this._success_response({ gallery_ids, client_ip });
  }

  _validate_toggle(): ValidatedResult {
    const gallery_id = this._get_form("gallery_id");
    const client_ip = this._client_ip();

    if (!this._require("gallery_id", gallery_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({ gallery_id: this._json_parse(gallery_id), client_ip });
  }
}

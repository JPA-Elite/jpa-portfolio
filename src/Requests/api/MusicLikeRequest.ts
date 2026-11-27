import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class MusicLikeRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("counts") && route.includes("batch")) {
      return this._validate_counts_batch();
    }
    if (route.includes("counts")) {
      return this._validate_counts();
    }
    if (route.includes("toggle")) {
      return this._validate_toggle();
    }

    return this._unknown_route();
  }

  _validate_counts(): ValidatedResult {
    const client_ip = this._client_ip();
    const music_id = String(this._get_args("music_id", "")).trim();
    return this._success_response({ music_id, client_ip });
  }

  _validate_counts_batch(): ValidatedResult {
    const client_ip = this._client_ip();
    const raw_ids = String(this._get_args("music_ids", "")).trim();
    const music_ids = raw_ids
      .split(",")
      .map((mid) => mid.trim())
      .filter((mid) => mid)
      .slice(0, 50);
    return this._success_response({ music_ids, client_ip });
  }

  _validate_toggle(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const music_id = data.music_id;
    const is_like = data.is_like ?? true;
    const client_ip = this._client_ip();

    if (!this._require("music_id", music_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({
      music_id,
      is_like: this._parse_bool(is_like, true),
      client_ip,
    });
  }
}

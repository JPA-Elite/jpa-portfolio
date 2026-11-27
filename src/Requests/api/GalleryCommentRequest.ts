import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class GalleryCommentRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("like")) {
      return this._validate_toggle_like();
    }
    if (route.includes("delete")) {
      return this._validate_delete();
    }
    if (route.includes("comments")) {
      if (this.ctx.method === "GET") {
        return this._validate_list();
      }
      return this._validate_store();
    }

    return this._unknown_route();
  }

  _validate_list(): ValidatedResult {
    const ip_address = this._client_ip();

    if (this.ctx.method === "GET") {
      const gallery_id = this._get_args("gallery_id");
      const page = this._get_int("page", 1);
      const limit = this._get_int("limit", 10);
      return this._success_response({ gallery_id, page, limit, ip_address });
    }

    const data = this.ctx.json ?? {};
    const gallery_id = data.gallery_id;
    const text = data.text;

    return this._success_response({ gallery_id, text, ip_address });
  }

  _validate_store(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const gallery_id = data.gallery_id;
    const text = data.text;
    const ip_address = this._client_ip();

    return this._success_response({ gallery_id, text, ip_address });
  }

  _validate_delete(): ValidatedResult {
    const ip_address = this._client_ip();
    const comment_id = this.ctx.view_args.comment_id;

    if (comment_id) {
      return this._success_response({ comment_id, ip_address });
    }

    const data = this.ctx.json ?? {};
    const gallery_id = data.gallery_id;

    if (!this._require("gallery_id", gallery_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({ gallery_id, ip_address });
  }

  _validate_toggle_like(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const comment_id = data.comment_id;
    const ip_address = this._client_ip();

    if (!this._require("comment_id", comment_id)) {
      return this._invalid(this._errors);
    }

    return this._success_response({ comment_id, ip_address });
  }
}

import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class PageRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("gallery") && route.includes("page")) {
      return this._validate_gallery();
    }
    if (route.includes("vlog")) {
      return this._validate_vlog();
    }
    if (route.includes("profile")) {
      return this._validate_profile();
    }
    if (route.includes("add_portfolio")) {
      return this._validate_add_portfolio();
    }

    return this._unknown_route();
  }

  _validate_gallery(): ValidatedResult {
    const search_query = String(this._get_args("search", "")).trim();
    const tags_query = String(this._get_args("tags", "")).trim();
    const page = this._get_int("page", 1);
    return this._success_response({ search_query, tags_query, page });
  }

  _validate_vlog(): ValidatedResult {
    const search_query = String(this._get_args("search", "")).trim();
    const tags_query = String(this._get_args("tags", "")).trim();
    const page = this._get_int("page", 1);
    return this._success_response({ search_query, tags_query, page });
  }

  _validate_profile(): ValidatedResult {
    return this._success_response({});
  }

  _validate_add_portfolio(): ValidatedResult {
    return this._success_response({});
  }
}

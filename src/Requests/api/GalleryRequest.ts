import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class GalleryRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("list")) {
      return this._validate_list();
    }
    if (route.includes("add")) {
      return this._validate_store();
    }
    if (route.includes("update")) {
      return this._validate_update();
    }
    if (route.includes("delete")) {
      return this._validate_delete();
    }

    return this._unknown_route();
  }

  _validate_list(): ValidatedResult {
    const page = this._get_int("page", 1);
    const per_page = this._get_int("per_page", 10);
    const search_query = String(this._get_args("search", "")).trim();
    const order =
      String(this._get_args("order", "desc")).toUpperCase() === SortOrderStr.DESC
        ? SortOrder.DESC
        : SortOrder.ASC;

    return this._success_response({ page, per_page, search_query, order });
  }

  _payload(): Record<string, any> {
    const title = this._get_form("title");
    const description = this._get_form("description");
    const gallery_file = this._get_file("image_file");
    const tags = this._get_form("tags");

    return {
      title: this._parse_json_field(title),
      description: this._parse_json_field(description),
      gallery_file,
      tags: tags ? this._parse_json_field(tags) : [],
    };
  }

  _validate_store(): ValidatedResult {
    return this._success_response(this._payload());
  }

  _validate_update(): ValidatedResult {
    return this._success_response(this._payload());
  }

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

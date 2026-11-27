import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class KeyProjectRequest extends BaseRequest {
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
    let status_filter = String(this._get_args("status", "")).trim().toLowerCase();
    if (!["", "shipped", "building", "planned"].includes(status_filter)) {
      status_filter = "";
    }

    const is_active_raw = String(this._get_args("is_active", "")).trim().toLowerCase();
    let is_active_filter: boolean | null = null;
    if (["1", "true", "yes", "on"].includes(is_active_raw)) {
      is_active_filter = true;
    } else if (["0", "false", "no", "off"].includes(is_active_raw)) {
      is_active_filter = false;
    }

    const order =
      String(this._get_args("order", "desc")).toUpperCase() === SortOrderStr.DESC
        ? SortOrder.DESC
        : SortOrder.ASC;

    return this._success_response({
      page,
      per_page,
      search_query,
      status_filter,
      is_active_filter,
      order,
    });
  }

  _validate_store(): ValidatedResult {
    const title = this._get_form("title");
    const description = this._get_form("description");
    const image_file = this._get_file("image_file");
    const slides_meta = this._get_form("slides_meta");
    const sort_order = this._get_form("sort_order", 0);

    const data: Record<string, any> = {
      title: this._parse_json_field(title),
      description: this._parse_json_field(description),
      image_file,
      slide_files: this._get_files("slide_files"),
      slides_meta: slides_meta ? this._json_parse(slides_meta) ?? [] : [],
      stack: String(this._get_form("stack", "")).trim(),
      status: String(this._get_form("status", "planned")).trim(),
      demo_url: String(this._get_form("demo_url", "")).trim(),
      repo_url: String(this._get_form("repo_url", "")).trim(),
      sort_order: Number.parseInt(String(sort_order || 0), 10) || 0,
      is_active: this._parse_bool(this._get_form("is_active", "true")),
    };

    return this._success_response(data);
  }

  _validate_update(): ValidatedResult {
    const title = this._get_form("title");
    const description = this._get_form("description");
    const image_file = this._get_file("image_file");
    const slides_meta = this._get_form("slides_meta");
    const sort_order = this._get_form("sort_order");
    const is_active_raw = this._get_form("is_active");

    const data: Record<string, any> = {
      title: this._parse_json_field(title),
      description: this._parse_json_field(description),
      image_file,
      slide_files: this._get_files("slide_files"),
      slides_meta: slides_meta ? this._json_parse(slides_meta) : null,
      stack: this._get_form("stack"),
      status: this._get_form("status"),
      demo_url: this._get_form("demo_url"),
      repo_url: this._get_form("repo_url"),
      sort_order: sort_order !== null && sort_order !== "" ? Number.parseInt(String(sort_order), 10) : null,
      is_active: is_active_raw !== null ? this._parse_bool(is_active_raw) : null,
    };

    return this._success_response(data);
  }

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

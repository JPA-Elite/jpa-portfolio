import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class MusicRequest extends BaseRequest {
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
    const category = String(this._get_args("category", "")).trim();

    return this._success_response({ page, per_page, search_query, order, category });
  }

  _validate_store(): ValidatedResult {
    const data: Record<string, any> = {
      title: String(this._get_form("title", "")).trim(),
      artist: String(this._get_form("artist", "")).trim(),
      lyrics: String(this._get_form("lyrics", "")).trim(),
      category: String(this._get_form("category", "All")).trim(),
      music_file: this._get_file("music_file"),
      image_file: this._get_file("image_file"),
      music_url_input: String(this._get_form("music_url_input", "")).trim(),
      music_source_type: String(this._get_form("music_source_type", "file")).trim(),
    };

    return this._success_response(data);
  }

  _validate_update(): ValidatedResult {
    const data: Record<string, any> = {
      title: this._get_form("title"),
      artist: this._get_form("artist"),
      lyrics: this._get_form("lyrics"),
      category: this._get_form("category"),
      music_file: this._get_file("music_file"),
      image_file: this._get_file("image_file"),
      music_url_input: this._get_form("music_url_input"),
      music_source_type: this._get_form("music_source_type", "file"),
    };

    return this._success_response(data);
  }

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

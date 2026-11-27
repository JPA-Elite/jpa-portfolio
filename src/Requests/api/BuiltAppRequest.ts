import { normalize_technologies } from "@/Models/BuiltApp";
import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class BuiltAppRequest extends BaseRequest {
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
    let platform_filter = String(this._get_args("platform", "")).trim().toLowerCase();
    if (!["", "mobile", "desktop"].includes(platform_filter)) {
      platform_filter = "";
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
      platform_filter,
      is_active_filter,
      order,
    });
  }

  _validate_store(): ValidatedResult {
    const name = this._parse_json_field(this._get_form("name"));
    const short_description = this._parse_json_field(this._get_form("short_description"));
    const full_description = this._parse_json_field(this._get_form("full_description"));
    const technologies = normalize_technologies(
      this._parse_json_field(this._get_form("technologies")),
    );
    const snapshots_meta = this._get_form("snapshots_meta");
    const sort_order = this._get_form("sort_order", 0);

    const data: Record<string, any> = {
      name,
      short_description,
      full_description,
      technologies,
      slug: String(this._get_form("slug", "")).trim(),
      platform: String(this._get_form("platform", "Mobile")).trim(),
      version: String(this._get_form("version", "")).trim(),
      icon: String(this._get_form("icon", "apps-outline")).trim(),
      icon_image_file: this._get_file("icon_image_file"),
      download_url: String(this._get_form("download_url", "")).trim(),
      snapshot_files: this._get_files("snapshot_files"),
      snapshots_meta: snapshots_meta ? this._json_parse(snapshots_meta) : null,
      sort_order: Number.parseInt(String(sort_order || 0), 10) || 0,
      is_active: this._parse_bool(this._get_form("is_active", "true")),
    };

    if (!data.name || typeof data.name !== "object" || !String(data.name.en ?? "").trim()) {
      return this._invalid({ "name.en": "English name is required." });
    }

    return this._success_response(data);
  }

  _validate_update(): ValidatedResult {
    const name = this._parse_json_field(this._get_form("name"));
    const short_description = this._parse_json_field(this._get_form("short_description"));
    const full_description = this._parse_json_field(this._get_form("full_description"));
    const technologies_raw = this._get_form("technologies", null);
    const technologies =
      technologies_raw !== null && technologies_raw !== ""
        ? normalize_technologies(this._parse_json_field(technologies_raw))
        : null;
    const snapshots_meta = this._get_form("snapshots_meta");
    const sort_order = this._get_form("sort_order");
    const is_active_raw = this._get_form("is_active");

    const data: Record<string, any> = {
      name:
        name && typeof name === "object" && Object.values(name).some((v) => String(v ?? "").trim())
          ? name
          : null,
      short_description:
        short_description && typeof short_description === "object" ? short_description : null,
      full_description:
        full_description && typeof full_description === "object" ? full_description : null,
      technologies,
      slug: this._get_form("slug"),
      platform: this._get_form("platform"),
      version: this._get_form("version"),
      icon: this._get_form("icon"),
      icon_image_file: this._get_file("icon_image_file"),
      download_url: this._get_form("download_url"),
      snapshot_files: this._get_files("snapshot_files"),
      snapshots_meta: snapshots_meta ? this._json_parse(snapshots_meta) : null,
      sort_order: sort_order !== null && sort_order !== "" ? Number.parseInt(String(sort_order), 10) : null,
      is_active: is_active_raw !== null ? this._parse_bool(is_active_raw) : null,
    };

    data.slug = data.slug !== null ? String(data.slug).trim() : null;
    for (const key of ["platform", "version", "icon", "download_url"]) {
      data[key] = data[key] !== null ? String(data[key]).trim() : null;
    }

    return this._success_response(data);
  }

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

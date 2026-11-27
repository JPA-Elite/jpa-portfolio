import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class CompanyRoadmapRequest extends BaseRequest {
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
    const employment_type_filter = String(this._get_args("employment_type", "")).trim();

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
      employment_type_filter,
      is_active_filter,
      order,
    });
  }

  _validate_store(): ValidatedResult {
    const activities_meta = this._get_form("activities_meta");

    const data: Record<string, any> = {
      company_name: String(this._get_form("company_name", "")).trim(),
      role_title: String(this._get_form("role_title", "")).trim(),
      period: String(this._get_form("period", "")).trim(),
      employment_type: String(this._get_form("employment_type", "experience")).trim(),
      location: String(this._get_form("location", "")).trim(),
      definition: String(this._get_form("definition", "")).trim(),
      definition_i18n: {
        en: String(this._get_form("definition", "")).trim(),
        ceb: String(this._get_form("definition_ceb", "")).trim(),
        fil_PH: String(this._get_form("definition_fil", "")).trim(),
      },
      summary: String(this._get_form("summary", "")).trim(),
      summary_i18n: {
        en: String(this._get_form("summary", "")).trim(),
        ceb: String(this._get_form("summary_ceb", "")).trim(),
        fil_PH: String(this._get_form("summary_fil", "")).trim(),
      },
      role_title_i18n: {
        en: String(this._get_form("role_title", "")).trim(),
        ceb: String(this._get_form("role_title_ceb", "")).trim(),
        fil_PH: String(this._get_form("role_title_fil", "")).trim(),
      },
      highlights: this._get_form("highlights"),
      highlights_i18n: {
        en: this._get_form("highlights"),
        ceb: this._get_form("highlights_ceb"),
        fil_PH: this._get_form("highlights_fil"),
      },
      accent_color: String(this._get_form("accent_color", "#2962ff")).trim(),
      sort_order: this._get_form_int("sort_order", 0),
      is_active: this._parse_bool(this._get_form("is_active", "true")),
      cover_image_file: this._get_file("cover_image_file"),
      activity_files: this._get_files("activity_files"),
      activities_meta: activities_meta ? this._json_parse(activities_meta) ?? [] : [],
    };

    return this._success_response(data);
  }

  _validate_update(): ValidatedResult {
    const activities_meta = this._get_form("activities_meta");
    const is_active_raw = this._get_form("is_active");
    const sort_order = this._get_form("sort_order");

    const data: Record<string, any> = {
      company_name: this._get_form("company_name"),
      role_title: this._get_form("role_title"),
      period: this._get_form("period"),
      employment_type: this._get_form("employment_type"),
      location: this._get_form("location"),
      definition: this._get_form("definition"),
      definition_i18n: {
        en: String(this._get_form("definition", "")).trim(),
        ceb: String(this._get_form("definition_ceb", "")).trim(),
        fil_PH: String(this._get_form("definition_fil", "")).trim(),
      },
      summary: this._get_form("summary"),
      summary_i18n: {
        en: String(this._get_form("summary", "")).trim(),
        ceb: String(this._get_form("summary_ceb", "")).trim(),
        fil_PH: String(this._get_form("summary_fil", "")).trim(),
      },
      role_title_i18n: {
        en: String(this._get_form("role_title", "")).trim(),
        ceb: String(this._get_form("role_title_ceb", "")).trim(),
        fil_PH: String(this._get_form("role_title_fil", "")).trim(),
      },
      highlights: this._get_form("highlights"),
      highlights_i18n: {
        en: this._get_form("highlights"),
        ceb: this._get_form("highlights_ceb"),
        fil_PH: this._get_form("highlights_fil"),
      },
      accent_color: this._get_form("accent_color"),
      sort_order: sort_order !== null && sort_order !== "" ? Number.parseInt(String(sort_order), 10) : null,
      is_active: is_active_raw !== null ? this._parse_bool(is_active_raw) : null,
      cover_image_file: this._get_file("cover_image_file"),
      activity_files: this._get_files("activity_files"),
      activities_meta: activities_meta ? this._json_parse(activities_meta) : null,
    };

    return this._success_response(data);
  }

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

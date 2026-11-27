import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder } from "@/core/configurations";

export class DashboardRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("visits") && route.includes("list")) {
      return this._validate_visits_list();
    }
    if (route.includes("visits") && route.includes("delete")) {
      return this._validate_visits_delete();
    }
    if (route.includes("activity") && route.includes("delete")) {
      return this._validate_recent_activity_delete();
    }
    if (route.includes("clear") && route.includes("visitors")) {
      return this._validate_clear_all_visitors();
    }
    if (route.includes("clear") && route.includes("activity")) {
      return this._validate_clear_all_activity();
    }
    if (route.includes("recent")) {
      return this._validate_recent_activity();
    }
    if (route.includes("summary")) {
      return this._validate_summary();
    }

    return this._unknown_route();
  }

  _page_and_per_page(): [number, number] {
    let page = this._get_int("page", 1);
    let per_page = this._get_int("perPage", 10);
    page = Number.isNaN(page) ? 1 : Math.max(1, page);
    per_page = Number.isNaN(per_page) ? 10 : Math.max(1, Math.min(per_page, 100));
    return [page, per_page];
  }

  _validate_visits_list(): ValidatedResult {
    const [page, per_page] = this._page_and_per_page();
    const order_str = String(this._get_args("order", "desc")).toLowerCase();
    const search = String(this._get_args("search", "")).trim().toLowerCase();
    const order = order_str === "desc" ? SortOrder.DESC : SortOrder.ASC;

    return this._success_response({ page, per_page, order, search });
  }

  _validate_visits_delete(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const records = data.records ?? [];
    return this._success_response({ records });
  }

  _validate_recent_activity_delete(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const record_ids = data.record_ids ?? [];
    return this._success_response({ record_ids });
  }

  _validate_clear_all_visitors(): ValidatedResult {
    return this._success_response({});
  }

  _validate_clear_all_activity(): ValidatedResult {
    return this._success_response({});
  }

  _validate_recent_activity(): ValidatedResult {
    const [page, per_page] = this._page_and_per_page();
    const order_str = String(this._get_args("order", "desc")).toLowerCase();
    const search = String(this._get_args("search", "")).trim();
    const order = order_str === "desc" ? SortOrder.DESC : SortOrder.ASC;

    return this._success_response({ page, per_page, order, search });
  }

  _validate_summary(): ValidatedResult {
    let recent_limit = this._get_int("recent_limit", 0);
    recent_limit = Number.isNaN(recent_limit) ? 0 : Math.max(0, Math.min(recent_limit, 100));
    return this._success_response({ recent_limit });
  }
}

import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { SortOrder, SortOrderStr } from "@/core/configurations";

export class LoginAttemptRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("delete")) {
      return this._validate_delete();
    }

    return this._validate_list();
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

  _validate_delete(): ValidatedResult {
    return this._success_response({});
  }
}

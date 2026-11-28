import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_paginated_login_attempt_list: vi.fn(),
    delete_login_attempt: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  login_attempt_service: () => state.service,
}));

import {
  delete_login_attempt_route,
  login_attempt_list_route,
} from "@/Controllers/api/LoginAttemptController";
import {
  LOGIN_ATTEMPT_DELETE_MSG,
  LOGIN_ATTEMPT_NOT_FOUND_ERROR,
} from "@/constants/messages";
import { SortOrder } from "@/core/configurations";

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("login_attempt_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns a paginated list of attempts", async () => {
    state.service.get_paginated_login_attempt_list.mockResolvedValue([
      [{ to_dict: () => ({ _id: "a1", username: "admin" }) }],
      7,
    ]);

    const response = await login_attempt_list_route(
      new Request("http://localhost/admin/api/login-attempts?page=2&per_page=5&search=admin&order=asc"),
    );

    expect(state.service.get_paginated_login_attempt_list).toHaveBeenCalledWith(
      2,
      5,
      SortOrder.ASC,
      "admin",
    );
    expect(await payload(response)).toEqual({
      login_attempt: [{ _id: "a1", username: "admin" }],
      total_login_attempt: 7,
      total_pages: 2,
      search: "admin",
    });
  });

  it("defaults to the first page", async () => {
    state.service.get_paginated_login_attempt_list.mockResolvedValue([[], 0]);

    await login_attempt_list_route(new Request("http://localhost/admin/api/login-attempts"));

    expect(state.service.get_paginated_login_attempt_list).toHaveBeenCalledWith(
      1,
      10,
      SortOrder.DESC,
      "",
    );
  });
});

describe("delete_login_attempt_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("deletes an existing attempt", async () => {
    state.service.delete_login_attempt.mockResolvedValue(true);

    const response = await delete_login_attempt_route(
      new Request("http://localhost/admin/api/login-attempt-delete/a1", { method: "DELETE" }),
      "a1",
    );

    expect(state.service.delete_login_attempt).toHaveBeenCalledWith("a1");
    expect(await payload(response)).toEqual({ message: LOGIN_ATTEMPT_DELETE_MSG });
  });

  it("returns 404 for an unknown attempt", async () => {
    state.service.delete_login_attempt.mockResolvedValue(false);

    const response = await delete_login_attempt_route(
      new Request("http://localhost/admin/api/login-attempt-delete/a1", { method: "DELETE" }),
      "a1",
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ message: LOGIN_ATTEMPT_NOT_FOUND_ERROR });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginAttemptService } from "@/Services/LoginAttemptService";
import { LoginAttempt } from "@/Models/LoginAttempt";

function repository() {
  return {
    get_login_attempt_by_id: vi.fn(),
    get_paginated_login_attempt_list: vi.fn(),
    delete_login_attempt: vi.fn(),
  };
}

describe("LoginAttemptService", () => {
  let repo: ReturnType<typeof repository>;
  let service: LoginAttemptService;

  beforeEach(() => {
    repo = repository();
    service = new LoginAttemptService(repo as any);
  });

  it("maps entries and converts lockouts to Philippine time", async () => {
    repo.get_paginated_login_attempt_list.mockResolvedValue([
      [
        { _id: "a1", attempts: 3, lockout_until: "2026-01-01T00:00:00Z", device: "Chrome" },
        { _id: "a2", attempts: 1, lockout_until: null, device: "Firefox" },
      ],
      2,
    ]);

    const [items, total] = await service.get_paginated_login_attempt_list(
      1,
      10,
      "desc",
      "chrome",
    );

    expect(repo.get_paginated_login_attempt_list).toHaveBeenCalledWith(1, 10, "desc", "chrome");
    expect(items[0]).toBeInstanceOf(LoginAttempt);
    expect(items[0]._id).toBe("a1");
    expect(String(items[0].lockout_until)).toContain("2026");
    expect(items[0].lockout_until).not.toBe("2026-01-01T00:00:00Z");
    expect(items[1].lockout_until).toBeNull();
    expect(total).toBe(2);
  });

  it("keeps an unparseable lockout untouched", async () => {
    repo.get_paginated_login_attempt_list.mockResolvedValue([
      [{ _id: "a1", lockout_until: { bad: true } }],
      1,
    ]);

    const [items] = await service.get_paginated_login_attempt_list(1, 10, null);

    expect(items[0].lockout_until).toEqual({ bad: true });
  });

  it("deletes an existing entry", async () => {
    repo.get_login_attempt_by_id.mockResolvedValue({ _id: "a1" });
    repo.delete_login_attempt.mockResolvedValue(true);

    expect(await service.delete_login_attempt("a1")).toBe(true);
    expect(repo.delete_login_attempt).toHaveBeenCalledWith("a1");
  });

  it("refuses to delete a missing entry", async () => {
    repo.get_login_attempt_by_id.mockResolvedValue(null);

    expect(await service.delete_login_attempt("missing")).toBe(false);
    expect(repo.delete_login_attempt).not.toHaveBeenCalled();
  });
});

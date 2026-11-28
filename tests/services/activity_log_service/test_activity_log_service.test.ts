import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActivityLogService } from "@/Services/ActivityLogService";
import { ActivityLog } from "@/Models/ActivityLog";

function repository() {
  return {
    insert: vi.fn(),
    delete_by_ids: vi.fn(),
    delete_all: vi.fn(),
    get_paginated: vi.fn(),
    find_recent: vi.fn(),
  };
}

describe("ActivityLogService", () => {
  let repo: ReturnType<typeof repository>;
  let service: ActivityLogService;

  beforeEach(() => {
    repo = repository();
    service = new ActivityLogService(repo as any);
  });

  it("normalizes the entry before inserting", async () => {
    repo.insert.mockResolvedValue({ insertedId: "a1" });

    const result = await service.log_admin_activity({
      method: "POST",
      path: "/admin/api/gallery-add",
      status_code: 201,
      timestamp: "2026-01-01T00:00:00Z",
      extra_field: "kept",
    });

    expect(result).toEqual({ insertedId: "a1" });
    const stored = repo.insert.mock.calls[0][0];
    expect(stored).toMatchObject({
      method: "POST",
      path: "/admin/api/gallery-add",
      status_code: 201,
      timestamp: "2026-01-01T00:00:00Z",
      extra_field: "kept",
    });
    expect(stored.body).toBeUndefined();
    expect(stored._id).toBeUndefined();
  });

  it("drops empty optional fields", async () => {
    repo.insert.mockResolvedValue({ insertedId: "a2" });

    await service.log_admin_activity({ method: "GET" });

    expect(repo.insert.mock.calls[0][0]).not.toHaveProperty("body");
    expect(repo.insert.mock.calls[0][0]).not.toHaveProperty("user_id");
  });

  it("delegates deletions and paging", async () => {
    repo.delete_by_ids.mockResolvedValue({ deletedCount: 2 });
    repo.delete_all.mockResolvedValue({ deletedCount: 9 });
    repo.get_paginated.mockResolvedValue([[{ _id: "a1" }], 5]);
    repo.find_recent.mockResolvedValue([{ _id: "a1" }]);

    expect(await service.delete_by_ids(["a1", "a2"])).toEqual({ deletedCount: 2 });
    expect(await service.delete_all()).toEqual({ deletedCount: 9 });
    expect(await service.get_paginated(2, 20, "asc", "gallery")).toEqual([[{ _id: "a1" }], 5]);
    expect(await service.find_recent(5)).toEqual([{ _id: "a1" }]);

    expect(repo.get_paginated).toHaveBeenCalledWith(2, 20, "asc", "gallery");
    expect(repo.find_recent).toHaveBeenCalledWith(5);
  });

  it("uses paging defaults", async () => {
    repo.get_paginated.mockResolvedValue([[], 0]);

    await service.get_paginated();

    expect(repo.get_paginated).toHaveBeenCalledWith(1, 10, null, "");
  });

  it("builds ActivityLog models from input", () => {
    const model = ActivityLog.from_dict({ _id: "a1", method: "POST", path: "/x", status_code: 200 });

    expect(model).toBeInstanceOf(ActivityLog);
    expect(model.to_dict()).toMatchObject({ _id: "a1", method: "POST", path: "/x" });
  });
});

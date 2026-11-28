import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  upload_file_to_cloudinary: vi.fn(),
  cleanup_uploaded_files: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

import { BuiltAppService } from "@/Services/BuiltAppService";
import { BuiltApp } from "@/Models/BuiltApp";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_built_app_by_id: vi.fn(),
    get_paginated_built_apps: vi.fn(),
    get_active_built_apps: vi.fn(),
    find_active_built_app_by_slug: vi.fn(),
    find_by_slug_like: vi.fn(),
    count_built_apps: vi.fn(),
    add_built_app: vi.fn(),
    add_many_built_apps: vi.fn(),
    update_built_app: vi.fn(),
    delete_built_app: vi.fn(),
  };
}

describe("BuiltAppService", () => {
  let repo: ReturnType<typeof repository>;
  let service: BuiltAppService;

  beforeEach(() => {
    repo = repository();
    service = new BuiltAppService(repo as any);
    state.upload_file_to_cloudinary.mockReset();
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
  });

  it("maps paginated apps", async () => {
    repo.get_paginated_built_apps.mockResolvedValue([[{ _id: "a1", slug: "notes" }], 1]);

    const [apps, total] = await service.get_paginated_built_apps(1, 10, SortOrder.ASC, "n", "mobile", true);

    expect(repo.get_paginated_built_apps).toHaveBeenCalledWith(1, 10, SortOrder.ASC, "n", "mobile", true);
    expect(apps[0]).toBeInstanceOf(BuiltApp);
    expect(apps[0].slug).toBe("notes");
    expect(total).toBe(1);
  });

  it("maps active apps and slug lookups", async () => {
    repo.get_active_built_apps.mockResolvedValue([{ _id: "a1", slug: "notes" }]);
    repo.find_active_built_app_by_slug.mockResolvedValue({ _id: "a2", slug: "notes" });

    expect((await service.get_active_built_apps())[0]).toBeInstanceOf(BuiltApp);
    const app = await service.get_active_built_app_by_slug("notes");
    expect(app).toBeInstanceOf(BuiltApp);
  });

  it("returns null for an unknown slug", async () => {
    repo.find_active_built_app_by_slug.mockResolvedValue(null);

    expect(await service.get_active_built_app_by_slug("missing")).toBeNull();
  });

  it("normalizes slugs", () => {
    expect(service._normalize_slug("  My App!  ")).toBe("my-app");
    expect(service._normalize_slug("notes_2")).toBe("notes-2");
    expect(service._normalize_slug("")).toMatch(/^app-[a-f0-9]{6}$/);
  });

  it("ensures unique slugs", async () => {
    repo.find_by_slug_like.mockResolvedValueOnce([]);
    expect(await service._ensure_unique_slug("notes")).toBe("notes");

    repo.find_by_slug_like.mockResolvedValueOnce([{ _id: "1", slug: "notes" }]);
    expect(await service._ensure_unique_slug("notes")).toBe("notes-2");

    repo.find_by_slug_like.mockResolvedValueOnce([
      { _id: "1", slug: "notes" },
      { _id: "2", slug: "notes-2" },
    ]);
    expect(await service._ensure_unique_slug("notes")).toBe("notes-3");

    repo.find_by_slug_like.mockResolvedValueOnce([{ _id: "1", slug: "notes" }]);
    expect(await service._ensure_unique_slug("notes", "1")).toBe("notes");
  });

  it("copies text and paragraphs across locales", () => {
    expect(service._same_text("Notes")).toEqual({
      en: "Notes",
      ceb: "Notes",
      fr: "Notes",
      fil_PH: "Notes",
    });
    expect(service._same_paragraphs([" One ", "", "Two"])).toEqual({
      en: ["One", "Two"],
      ceb: ["One", "Two"],
      fr: ["One", "Two"],
      fil_PH: ["One", "Two"],
    });
  });

  it("seeds defaults only when empty", async () => {
    repo.count_built_apps.mockResolvedValueOnce(0);
    repo.add_many_built_apps.mockResolvedValue([]);

    const seeded = await service.seed_default_built_apps_if_empty();

    expect(seeded).toBeGreaterThan(0);
    expect(repo.add_many_built_apps.mock.calls[0][0]).toHaveLength(seeded);

    repo.count_built_apps.mockResolvedValueOnce(2);
    expect(await service.seed_default_built_apps_if_empty()).toBe(0);
    expect(repo.add_many_built_apps).toHaveBeenCalledTimes(1);
  });

  it("deletes an app and cleans cloudinary assets", async () => {
    repo.get_built_app_by_id.mockResolvedValue({
      _id: "a1",
      icon_image_url: "https://res.cloudinary.com/demo/icon.webp",
      snapshots: [{ image_url: "https://res.cloudinary.com/demo/s1.webp" }, {}],
    });
    repo.delete_built_app.mockResolvedValue(true);

    expect(await service.delete_built_app("a1")).toBe(true);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledTimes(2);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://res.cloudinary.com/demo/icon.webp");
  });

  it("keeps external images when deleting", async () => {
    repo.get_built_app_by_id.mockResolvedValue({ _id: "a1", icon_image_url: "https://example.com/icon.webp" });
    repo.delete_built_app.mockResolvedValue(true);

    await service.delete_built_app("a1");

    expect(state.cleanup_uploaded_files).not.toHaveBeenCalled();
  });

  it("returns false when deleting a missing app", async () => {
    repo.get_built_app_by_id.mockResolvedValue(null);

    expect(await service.delete_built_app("missing")).toBe(false);
    expect(repo.delete_built_app).not.toHaveBeenCalled();
  });
});

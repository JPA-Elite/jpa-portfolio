import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  upload_file_to_cloudinary: vi.fn(),
  cleanup_uploaded_files: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

import { KeyProjectService } from "@/Services/KeyProjectService";
import { KeyProject } from "@/Models/KeyProject";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_key_project_by_id: vi.fn(),
    get_paginated_key_projects: vi.fn(),
    get_active_key_projects: vi.fn(),
    count_key_projects: vi.fn(),
    add_key_project: vi.fn(),
    add_many_key_projects: vi.fn(),
    update_key_project: vi.fn(),
    delete_key_project: vi.fn(),
  };
}

describe("KeyProjectService", () => {
  let repo: ReturnType<typeof repository>;
  let service: KeyProjectService;

  beforeEach(() => {
    repo = repository();
    service = new KeyProjectService(repo as any);
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
  });

  it("maps paginated projects", async () => {
    repo.get_paginated_key_projects.mockResolvedValue([[{ _id: "p1", stack: "Next.js" }], 2]);

    const [projects, total] = await service.get_paginated_key_projects(1, 10, SortOrder.DESC, "p", "shipped", false);

    expect(repo.get_paginated_key_projects).toHaveBeenCalledWith(1, 10, SortOrder.DESC, "p", "shipped", false);
    expect(projects[0]).toBeInstanceOf(KeyProject);
    expect(projects[0].stack).toBe("Next.js");
    expect(total).toBe(2);
  });

  it("maps active projects", async () => {
    repo.get_active_key_projects.mockResolvedValue([{ _id: "p1", stack: "Next.js" }]);

    const projects = await service.get_active_key_projects();

    expect(projects[0]).toBeInstanceOf(KeyProject);
  });

  it("normalizes localized maps", () => {
    expect(service._localized_map({ en: "Title", ceb: "Titulo" }).ceb).toBe("Titulo");
    expect(service._localized_map("Title")).toEqual({
      en: "Title",
      ceb: "Title",
      fr: "Title",
      fil_PH: "Title",
    });
    expect(service._localized_map(null, { en: "Fallback" }).en).toBe("Fallback");
  });

  it("seeds defaults only when empty", async () => {
    repo.count_key_projects.mockResolvedValueOnce(0);
    repo.add_many_key_projects.mockResolvedValue([]);

    const seeded = await service.seed_default_projects_if_empty();

    expect(seeded).toBeGreaterThan(0);
    expect(repo.add_many_key_projects.mock.calls[0][0]).toHaveLength(seeded);

    repo.count_key_projects.mockResolvedValueOnce(1);
    expect(await service.seed_default_projects_if_empty()).toBe(0);
  });

  it("falls back to bundled images when cloudinary is unavailable", async () => {
    repo.count_key_projects.mockResolvedValueOnce(0);
    repo.add_many_key_projects.mockResolvedValue([]);
    state.upload_file_to_cloudinary.mockReset();
    state.upload_file_to_cloudinary.mockResolvedValue(null);

    await service.seed_default_projects_if_empty();

    const seeded = repo.add_many_key_projects.mock.calls[0][0] as KeyProject[];
    expect(seeded[0].image_url).toBe("/static/images/jaom.webp");
    expect(seeded[1].image_url).toBe("/static/images/no-project.webp");
  });

  it("uses cloudinary urls when uploads succeed", async () => {
    repo.count_key_projects.mockResolvedValueOnce(0);
    repo.add_many_key_projects.mockResolvedValue([]);
    state.upload_file_to_cloudinary.mockReset();
    state.upload_file_to_cloudinary.mockResolvedValue("https://res.cloudinary.com/demo/jaom.webp");

    await service.seed_default_projects_if_empty();

    const seeded = repo.add_many_key_projects.mock.calls[0][0] as KeyProject[];
    expect(seeded[0].image_url).toBe("https://res.cloudinary.com/demo/jaom.webp");
  });

  it("deletes a project and cleans cloudinary assets", async () => {
    repo.get_key_project_by_id.mockResolvedValue({
      _id: "p1",
      image_url: "https://res.cloudinary.com/demo/cover.webp",
      slides: [{ image_url: "https://res.cloudinary.com/demo/s1.webp" }, {}],
    });
    repo.delete_key_project.mockResolvedValue(true);

    expect(await service.delete_key_project("p1")).toBe(true);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledTimes(2);
  });

  it("keeps external images and reports missing projects", async () => {
    repo.get_key_project_by_id.mockResolvedValueOnce({ _id: "p1", image_url: "https://example.com/a.webp" });
    repo.delete_key_project.mockResolvedValue(true);
    await service.delete_key_project("p1");
    expect(state.cleanup_uploaded_files).not.toHaveBeenCalled();

    repo.get_key_project_by_id.mockResolvedValueOnce(null);
    expect(await service.delete_key_project("missing")).toBe(false);
  });
});

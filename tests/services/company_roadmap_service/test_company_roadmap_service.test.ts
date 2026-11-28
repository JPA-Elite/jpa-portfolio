import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  cleanup_uploaded_files: vi.fn(),
  upload_file_to_cloudinary: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

import { CompanyRoadmapService } from "@/Services/CompanyRoadmapService";
import { CompanyRoadmap } from "@/Models/CompanyRoadmap";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_company_roadmap_by_id: vi.fn(),
    get_paginated_company_roadmaps: vi.fn(),
    get_active_company_roadmaps: vi.fn(),
    count_company_roadmaps: vi.fn(),
    add_company_roadmap: vi.fn(),
    add_many_company_roadmaps: vi.fn(),
    update_company_roadmap: vi.fn(),
    delete_company_roadmap: vi.fn(),
  };
}

describe("CompanyRoadmapService", () => {
  let repo: ReturnType<typeof repository>;
  let service: CompanyRoadmapService;

  beforeEach(() => {
    repo = repository();
    service = new CompanyRoadmapService(repo as any);
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
  });

  it("maps paginated entries", async () => {
    repo.get_paginated_company_roadmaps.mockResolvedValue([
      [{ _id: "r1", company_name: "Acme" }],
      3,
    ]);

    const [roadmaps, total] = await service.get_paginated_company_roadmaps(
      2,
      5,
      SortOrder.ASC,
      "acme",
      "experience",
      true,
    );

    expect(repo.get_paginated_company_roadmaps).toHaveBeenCalledWith(
      2,
      5,
      SortOrder.ASC,
      "acme",
      "experience",
      true,
    );
    expect(roadmaps[0]).toBeInstanceOf(CompanyRoadmap);
    expect(roadmaps[0].company_name).toBe("Acme");
    expect(total).toBe(3);
  });

  it("maps active entries", async () => {
    repo.get_active_company_roadmaps.mockResolvedValue([{ _id: "r1" }]);

    expect((await service.get_active_company_roadmaps())[0]).toBeInstanceOf(CompanyRoadmap);
  });

  it("normalizes highlights from arrays and text", () => {
    expect(service._normalize_highlights([" One ", "", "Two"])).toEqual(["One", "Two"]);
    expect(service._normalize_highlights("One\n\n Two ")).toEqual(["One", "Two"]);
    expect(service._normalize_highlights(null)).toEqual([]);
  });

  it("normalizes accent colors", () => {
    expect(service._normalize_accent_color("")).toBe("#2962ff");
    expect(service._normalize_accent_color("2962ff")).toBe("#2962ff");
    expect(service._normalize_accent_color("#abc")).toBe("#abc");
    expect(service._normalize_accent_color("#abcdef")).toBe("#abcdef");
    expect(service._normalize_accent_color("#abcd")).toBe("#2962ff");
  });

  it("seeds defaults only when empty", async () => {
    repo.count_company_roadmaps.mockResolvedValueOnce(0);
    repo.add_many_company_roadmaps.mockResolvedValue([]);

    const seeded = await service.seed_default_company_roadmaps_if_empty();

    expect(seeded).toBeGreaterThan(0);
    expect(repo.add_many_company_roadmaps.mock.calls[0][0]).toHaveLength(seeded);

    repo.count_company_roadmaps.mockResolvedValueOnce(2);
    expect(await service.seed_default_company_roadmaps_if_empty()).toBe(0);
  });

  it("deletes an entry and cleans cloudinary assets", async () => {
    repo.get_company_roadmap_by_id.mockResolvedValue({
      _id: "r1",
      cover_image_url: "https://res.cloudinary.com/demo/cover.webp",
      activities: [{ image_url: "https://res.cloudinary.com/demo/a1.webp" }, {}],
    });
    repo.delete_company_roadmap.mockResolvedValue(true);

    expect(await service.delete_company_roadmap("r1")).toBe(true);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledTimes(2);
  });

  it("reports missing entries", async () => {
    repo.get_company_roadmap_by_id.mockResolvedValue(null);

    expect(await service.delete_company_roadmap("missing")).toBe(false);
    expect(repo.delete_company_roadmap).not.toHaveBeenCalled();
  });
});

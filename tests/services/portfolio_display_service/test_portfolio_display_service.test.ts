import { describe, expect, it, vi } from "vitest";

import {
  localized_roadmap_employment_type,
  resolve_built_app_display,
  resolve_project_stack_display,
} from "@/Services/PortfolioDisplayService";

describe("localized_roadmap_employment_type", () => {
  it("maps known values through gettext", () => {
    const translate = vi.fn((msgid: string) => `t:${msgid}`);

    expect(localized_roadmap_employment_type("full_time", translate)).toBe(
      "t:Career_Roadmap_Employment_Full_Time",
    );
    expect(localized_roadmap_employment_type("Internship", translate)).toBe(
      "t:Career_Roadmap_Employment_Internship",
    );
  });

  it("keeps unknown values and blanks", () => {
    const translate = vi.fn((msgid: string) => msgid);

    expect(localized_roadmap_employment_type("contract", translate)).toBe(
      "Career_Roadmap_Employment_Contract",
    );
    expect(localized_roadmap_employment_type("unknown-type", translate)).toBe("unknown-type");
    expect(localized_roadmap_employment_type("", translate)).toBe("");
    expect(localized_roadmap_employment_type(null, translate)).toBe("");
  });
});

describe("resolve_project_stack_display", () => {
  it("localizes object stacks", () => {
    expect(resolve_project_stack_display({ en: "Next.js", ceb: "Sunod" }, "ceb")).toBe("Sunod");
    expect(resolve_project_stack_display({ en: "Next.js" }, "fr")).toBe("Next.js");
  });

  it("uses the seed map when the stack matches the English seed", () => {
    expect(
      resolve_project_stack_display("Next.js", "ceb", { en: "Next.js", ceb: "Sunod" }),
    ).toBe("Sunod");
  });

  it("keeps a custom stack untouched even with a seed map", () => {
    expect(
      resolve_project_stack_display("Custom Stack", "ceb", { en: "Next.js", ceb: "Sunod" }),
    ).toBe("Custom Stack");
  });

  it("trims plain strings", () => {
    expect(resolve_project_stack_display("  Next.js  ", "en")).toBe("Next.js");
    expect(resolve_project_stack_display(null, "en")).toBe("");
  });
});

describe("resolve_built_app_display", () => {
  it("localizes text and keeps the rest of the app data", () => {
    const result = resolve_built_app_display({
      slug: "notes",
      name: { en: "Notes", ceb: "Mga Nota" },
      short_description: { en: "Fast notes", ceb: "Paspas" },
      full_description: { en: ["One", " ", "Two"], ceb: ["Usa"] },
    }, "ceb");

    expect(result.slug).toBe("notes");
    expect(result.name).toBe("Mga Nota");
    expect(result.short_description).toBe("Paspas");
    expect(result.full_description).toEqual(["Usa"]);
    expect(result.snapshots).toEqual([]);
  });

  it("falls back to English and trims text", () => {
    const result = resolve_built_app_display({
      name: { en: " Notes " },
      short_description: { en: " Fast " },
      full_description: { en: [" One ", ""] },
    }, "fr");

    expect(result.name).toBe("Notes");
    expect(result.short_description).toBe("Fast");
    expect(result.full_description).toEqual(["One"]);
  });

  it("filters snapshots without images and keeps their order", () => {
    const result = resolve_built_app_display({
      snapshots: [
        { id: 1, image_url: "https://img/1.webp" },
        { id: 2 },
        { id: 3, image_url: "https://img/3.webp", sort_order: 0 },
      ],
    });

    expect(result.snapshots).toEqual([
      { id: 1, image_url: "https://img/1.webp", sort_order: 0 },
      { id: 3, image_url: "https://img/3.webp", sort_order: 0 },
    ]);
  });
});

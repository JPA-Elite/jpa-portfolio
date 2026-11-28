import { describe, expect, it } from "vitest";

import { KnowledgeBaseService } from "@/Services/KnowledgeBaseService";

const MARKDOWN = [
  "# Knowledge base",
  "",
  "## Projects",
  "Key: projects",
  "Aliases: work, portfolio",
  "I build web apps.",
  "",
  "## Music",
  "Aliases: songs",
  "Songs live on the social site.",
  "Heading-ceb: Musika",
  "Body-ceb: Ang musika.",
  "Aliases-ceb: kanta, awit",
  "",
].join("\n");

describe("KnowledgeBaseService", () => {
  it("parses sections, keys, aliases and bodies", () => {
    const sections = new KnowledgeBaseService({ text: MARKDOWN }).sections();

    expect(sections).toHaveLength(2);
    expect(sections[0]).toMatchObject({
      heading: "Projects",
      key: "projects",
      aliases: ["work", "portfolio"],
      body: "I build web apps.",
    });
    expect(sections[1].heading).toBe("Music");
    expect(sections[1].aliases).toEqual(["songs"]);
    expect(sections[1].body).toBe("Songs live on the social site.");
  });

  it("parses localized overrides", () => {
    const sections = new KnowledgeBaseService({ text: MARKDOWN }).sections();

    expect(sections[1].localized).toEqual({
      ceb: {
        heading: "Musika",
        body: "Ang musika.",
        aliases: ["kanta", "awit"],
      },
    });
  });

  it("caches parsed sections", () => {
    const service = new KnowledgeBaseService({ text: MARKDOWN });

    expect(service.sections()).toBe(service.sections());
  });

  it("returns no sections for empty or missing content", () => {
    expect(new KnowledgeBaseService({ text: "" }).sections()).toEqual([]);
    expect(new KnowledgeBaseService({ path: "does/not/exist.md" }).sections()).toEqual([]);
  });

  it("ignores lines before the first heading", () => {
    const sections = new KnowledgeBaseService({ text: "loose text\n## Only\nBody" }).sections();

    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({ heading: "Only", body: "Body", aliases: [] });
  });

  it("keeps empty localized values out when the locale is missing", () => {
    const sections = new KnowledgeBaseService({ text: "## A\nHeading-: nope\nBody-ceb: hi" }).sections();

    expect(sections[0].localized).toEqual({ ceb: { body: "hi" } });
  });
});

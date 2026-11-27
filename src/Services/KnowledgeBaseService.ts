import fs from "node:fs";
import path from "node:path";

export type KnowledgeSection = {
  heading: string;
  key?: string;
  aliases: string[];
  body: string;
  localized: Record<string, Record<string, unknown>>;
};

type SectionState = { heading: string; lines: string[]; key?: string };

export const DEFAULT_KNOWLEDGE_BASE_PATH = path.resolve(
  process.cwd(),
  "src",
  "data",
  "knowledge_base.md",
);

export class KnowledgeBaseService {
  private readonly _path: string;
  private readonly _text: string | null;
  private _sections: KnowledgeSection[] | null = null;

  constructor(options: { path?: string; text?: string } = {}) {
    this._path = options.path ? path.resolve(options.path) : DEFAULT_KNOWLEDGE_BASE_PATH;
    this._text = options.text ?? null;
  }

  sections(): KnowledgeSection[] {
    if (this._sections === null) {
      const source = this._text !== null ? this._text : this._read_file();
      this._sections = this._parse(source);
    }
    return this._sections;
  }

  private _read_file(): string {
    try {
      return fs.readFileSync(this._path, "utf-8");
    } catch {
      return "";
    }
  }

  private _parse(markdown: string | null): KnowledgeSection[] {
    const sections: KnowledgeSection[] = [];
    let current: SectionState | null = null;
    let alias_lines: string[] = [];
    let localized: Record<string, Record<string, unknown>> = {};

    for (const raw_line of (markdown ?? "").split(/\r?\n/)) {
      const line = raw_line.replace(/\s+$/, "");

      if (line.startsWith("## ")) {
        if (current !== null) {
          sections.push(this._build(current, alias_lines, localized));
        }
        current = { heading: line.slice(3).trim(), lines: [] };
        alias_lines = [];
        localized = {};
      } else if (current !== null) {
        const lowered = line.toLowerCase();
        if (lowered.startsWith("aliases:")) {
          alias_lines.push(line);
        } else if (lowered.startsWith("key:")) {
          current.key = line.split(":").slice(1).join(":").trim().toLowerCase();
        } else if (
          lowered.startsWith("heading-") ||
          lowered.startsWith("body-") ||
          lowered.startsWith("aliases-")
        ) {
          this._parse_localized(localized, line);
        } else {
          current.lines.push(line);
        }
      }
    }

    if (current !== null) {
      sections.push(this._build(current, alias_lines, localized));
    }

    return sections;
  }

  private _parse_localized(
    localized: Record<string, Record<string, unknown>>,
    line: string,
  ): void {
    const dashIndex = line.indexOf("-");
    const field = (dashIndex === -1 ? line : line.slice(0, dashIndex)).toLowerCase();
    const rest = dashIndex === -1 ? "" : line.slice(dashIndex + 1);

    const colonIndex = rest.indexOf(":");
    const locale = (colonIndex === -1 ? rest : rest.slice(0, colonIndex)).trim();
    const value = colonIndex === -1 ? "" : rest.slice(colonIndex + 1).trim();

    if (!locale) {
      return;
    }

    const entry = localized[locale] ?? {};
    localized[locale] = entry;

    if (field === "heading") {
      entry.heading = value;
    } else if (field === "body") {
      entry.body = value;
    } else if (field === "aliases") {
      const aliases = (entry.aliases as string[]) ?? [];
      entry.aliases = aliases;
      for (const alias of value.split(",")) {
        const cleaned = alias.trim().toLowerCase();
        if (cleaned) {
          aliases.push(cleaned);
        }
      }
    }
  }

  private _build(
    current: SectionState,
    alias_lines: string[],
    localized: Record<string, Record<string, unknown>>,
  ): KnowledgeSection {
    const aliases: string[] = [];
    for (const line of alias_lines) {
      const colonIndex = line.indexOf(":");
      const rest = colonIndex === -1 ? "" : line.slice(colonIndex + 1);
      for (const alias of rest.split(",")) {
        const cleaned = alias.trim().toLowerCase();
        if (cleaned) {
          aliases.push(cleaned);
        }
      }
    }

    const body = current.lines
      .filter((item) => item.trim())
      .join("\n")
      .trim();

    return {
      heading: current.heading,
      key: current.key,
      aliases,
      body,
      localized,
    };
  }
}

import fs from "node:fs";
import path from "node:path";

const translations_root = path.join(process.cwd(), "translations");
const output_path = path.join(process.cwd(), "src", "constants", "catalogs.ts");
const locales = ["en", "ceb", "fr", "fil_PH"];

function unquote(value: string): string {
  const text = value.trim();
  if (!text.startsWith('"') || !text.endsWith('"')) {
    return text;
  }
  const body = text.slice(1, -1);
  return body
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
}

type Catalog = Record<string, string>;

function parse_po(file_path: string): Catalog {
  if (!fs.existsSync(file_path)) {
    return {};
  }
  const lines = fs.readFileSync(file_path, "utf-8").split(/\r?\n/);
  const catalog: Catalog = {};
  let msgid: string | null = null;
  let msgstr: string | null = null;
  let field: "msgid" | "msgstr" | null = null;

  const commit = () => {
    if (msgid && msgstr) {
      catalog[msgid] = msgstr;
    }
    msgid = null;
    msgstr = null;
    field = null;
  };

  for (const line of lines) {
    if (line.startsWith("msgid ")) {
      if (msgid !== null) {
        commit();
      }
      msgid = unquote(line.slice(6));
      field = "msgid";
      continue;
    }
    if (line.startsWith("msgstr ")) {
      msgstr = unquote(line.slice(7));
      field = "msgstr";
      continue;
    }
    if (line.startsWith('"')) {
      if (field === "msgid") {
        msgid = (msgid ?? "") + unquote(line);
      } else if (field === "msgstr") {
        msgstr = (msgstr ?? "") + unquote(line);
      }
      continue;
    }
    if (!line.trim()) {
      commit();
      continue;
    }
    field = null;
  }
  commit();
  return catalog;
}

const catalogs: Record<string, Catalog> = {};
for (const locale of locales) {
  catalogs[locale] = parse_po(
    path.join(translations_root, locale, "LC_MESSAGES", "messages.po"),
  );
}

const body = [
  "export type Catalog = Record<string, string>;",
  "export type Catalogs = Record<string, Catalog>;",
  "",
  "export const catalogs: Catalogs = {",
  ...locales.map(
    (locale) =>
      `  ${locale}: ${JSON.stringify(catalogs[locale], null, 2).replace(/\n/g, "\n  ")},`,
  ),
  "};",
  "",
].join("\n");

fs.writeFileSync(output_path, body, "utf-8");
console.log(
  `Wrote ${output_path} (${locales
    .map((locale) => `${locale}=${Object.keys(catalogs[locale]).length}`)
    .join(", ")})`,
);

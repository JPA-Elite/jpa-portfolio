import { describe, expect, it } from "vitest";
import {
  merge_css,
  module_entry_source,
  page_keys,
  read_bundle_config,
  scripts_for_page,
  styles_for_page,
} from "../../scripts/page-bundles";

describe("styles_for_page", () => {
  it("wraps page styles with common head and tail", () => {
    const config = read_bundle_config();
    const styles = styles_for_page(config, "gallery");
    expect(styles[0]).toBe("css/pages/styles.css");
    expect(styles).toContain("css/pages/gallery.css");
    expect(styles[styles.length - 1]).toBe("css/spinners/triple_loading.css");
  });

  it("keeps standalone pages free of common styles", () => {
    const config = read_bundle_config();
    const styles = styles_for_page(config, "music");
    expect(styles).not.toContain("css/pages/styles.css");
    expect(styles).toContain("css/pages/music.css");
  });

  it("uses admin common styles for admin pages", () => {
    const config = read_bundle_config();
    const styles = styles_for_page(config, "admin_dashboard");
    expect(styles).toContain("css/pages/admin/adminlte.css");
    expect(styles).not.toContain("css/pages/styles.css");
  });

  it("falls back to the default page for unknown keys", () => {
    const config = read_bundle_config();
    expect(styles_for_page(config, "nope")).toEqual(styles_for_page(config, config.default));
  });
});

describe("scripts_for_page", () => {
  const config = {
    routes: {},
    default: "sample",
    common: { js: ["js/utils.js", { src: "js/components/widget.js", module: true }] },
    admin_common: { js: [] },
    pages: {
      sample: {
        js: ["js/pages/sample.js", { src: "js/pages/sample-module.js", module: true }],
      },
    },
  };

  it("appends page scripts after common scripts", () => {
    const sources = scripts_for_page(config, "sample").map((entry) => entry.src);
    expect(sources).toEqual([
      "js/utils.js",
      "js/components/widget.js",
      "js/pages/sample.js",
      "js/pages/sample-module.js",
    ]);
  });

  it("marks module scripts", () => {
    const scripts = scripts_for_page(config, "sample");
    expect(scripts.find((entry) => entry.src === "js/pages/sample-module.js")?.module).toBe(true);
    expect(scripts.find((entry) => entry.src === "js/utils.js")?.module).toBe(false);
    expect(scripts.find((entry) => entry.src === "js/components/widget.js")?.module).toBe(true);
  });

  it("keeps vendor scripts in place", () => {
    const real = read_bundle_config();
    const sources = scripts_for_page(real, "vlog").map((entry) => entry.src);
    expect(sources).toContain("js/plyr/plyr.js");
  });

  it("lists every page key", () => {
    const real = read_bundle_config();
    expect(page_keys(real)).toContain("basic");
    expect(page_keys(real)).toContain("gallery");
    expect(new Set(page_keys(real)).size).toBe(page_keys(real).length);
  });
});

describe("module_entry_source", () => {
  it("emits one side effect import per module", () => {
    expect(module_entry_source(["pages/a.js", "pages/b.js"])).toBe(
      'import "./pages/a.js";\nimport "./pages/b.js";'
    );
  });

  it("emits nothing without modules", () => {
    expect(module_entry_source([])).toBe("");
  });
});

describe("merge_css", () => {
  it("joins parts in order", () => {
    expect(merge_css(["a{}", "b{}"])).toBe("a{}\nb{}");
  });

  it("strips a leading byte order mark", () => {
    expect(merge_css(["\uFEFFa{}"])).toBe("a{}");
  });

  it("hoists and dedupes import rules", () => {
    const merged = merge_css([
      '@import url("https://example.com/a.css");\na{}',
      'b{}\n@import url("https://example.com/a.css");\n@import url("https://example.com/b.css");',
    ]);
    expect(merged.startsWith('@import url("https://example.com/a.css");')).toBe(true);
    expect(merged).toContain('@import url("https://example.com/b.css");');
    expect(merged.match(/@import/g)).toHaveLength(2);
    expect(merged).toContain("a{}");
    expect(merged).toContain("b{}");
  });

  it("puts charset first", () => {
    const merged = merge_css(['@charset "UTF-8";\na{}', 'b{}']);
    expect(merged.startsWith('@charset "UTF-8";')).toBe(true);
    expect(merged.match(/@charset/g)).toHaveLength(1);
  });

  it("drops empty parts", () => {
    expect(merge_css(["a{}", "   ", ""])).toBe("a{}");
  });
});

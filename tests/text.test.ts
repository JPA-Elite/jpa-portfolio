import { describe, expect, it } from "vitest";
import { localized_text, truncate_text } from "@/utils/localized";
import { escapeRegex, ipBoundaryRegex, splitIpList } from "@/utils/text";

describe("localized_text", () => {
  it("prefers the requested locale and falls back to English", () => {
    const value = { en: "Hello", fr: "Bonjour" };
    expect(localized_text(value, "fr")).toBe("Bonjour");
    expect(localized_text(value, "ceb")).toBe("Hello");
  });

  it("uses the fallback for empty values", () => {
    expect(localized_text("   ", "en", "fallback")).toBe("fallback");
    expect(localized_text(null, "en", "fallback")).toBe("fallback");
  });
});

describe("truncate_text", () => {
  it("appends an ellipsis only when the text is longer", () => {
    expect(truncate_text("abcdef", 3)).toBe("abc ...");
    expect(truncate_text("abc", 3)).toBe("abc");
    expect(truncate_text(null)).toBe("");
  });
});

describe("text helpers", () => {
  it("escapes regular expression characters", () => {
    expect(escapeRegex("a.b*c")).toBe("a\\.b\\*c");
  });

  it("splits comma and whitespace separated IP lists", () => {
    expect(splitIpList("1.1.1.1, 2.2.2.2\n3.3.3.3")).toEqual(["1.1.1.1", "2.2.2.2", "3.3.3.3"]);
    expect(splitIpList("")).toEqual([]);
  });

  it("builds an IP boundary pattern", () => {
    expect(ipBoundaryRegex("1.1.1.1")).toBe("(^|[,\\s]+)1\\.1\\.1\\.1([,\\s]+|$)");
  });
});

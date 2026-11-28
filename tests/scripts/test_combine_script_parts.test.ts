import { describe, expect, it } from "vitest";
import { combine_script_parts } from "../../scripts/build-client";

describe("combine_script_parts", () => {
  it("keeps classic scripts first and appends module code", () => {
    expect(combine_script_parts(["a();", "b();"], "c();")).toBe("a();\n;\nb();\n;\nc();");
  });

  it("separates parts so asi cannot merge statements", () => {
    expect(combine_script_parts(["a()", "b()"], "")).toBe("a()\n;\nb()");
  });

  it("drops empty parts", () => {
    expect(combine_script_parts(["a();"], "")).toBe("a();");
    expect(combine_script_parts([], "x;")).toBe("x;");
    expect(combine_script_parts([], "")).toBe("");
  });

  it("trims surrounding whitespace", () => {
    expect(combine_script_parts(["  a();\n\n", "\n b(); \n"], "\n c();\n")).toBe(
      "a();\n;\nb();\n;\nc();"
    );
  });
});

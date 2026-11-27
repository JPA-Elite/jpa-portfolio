import { describe, expect, it } from "vitest";
import {
  is_admin_path,
  is_public_page,
  is_shared_path,
  normalize_host,
  page_site,
  split_host_port,
} from "@/site/domains";

describe("normalize_host", () => {
  it("strips scheme, path, port and trailing dots", () => {
    expect(normalize_host("https://WWW.Example.com:8080/path")).toBe("www.example.com");
    expect(normalize_host("example.com.")).toBe("example.com");
    expect(normalize_host("")).toBe("");
  });
});

describe("split_host_port", () => {
  it("splits numeric ports from hosts", () => {
    expect(split_host_port("Example.com:8080")).toEqual(["example.com", "8080"]);
    expect(split_host_port("example.com")).toEqual(["example.com", ""]);
    expect(split_host_port("")).toEqual(["", ""]);
  });
});

describe("path helpers", () => {
  it("detects admin paths", () => {
    expect(is_admin_path("/admin")).toBe(true);
    expect(is_admin_path("/admin/gallery")).toBe(true);
    expect(is_admin_path("/administrator")).toBe(false);
  });

  it("groups pages by site", () => {
    expect(page_site("/admin/gallery")).toBe("admin");
    expect(page_site("/music")).toBe("social");
    expect(page_site("/portfolio")).toBe("professional");
  });

  it("recognizes shared and public paths", () => {
    expect(is_shared_path("/static/css/pages/gallery.css")).toBe(true);
    expect(is_shared_path("/api/music-list")).toBe(true);
    expect(is_shared_path("/portfolio")).toBe(false);
    expect(is_public_page("/portfolio")).toBe(true);
    expect(is_public_page("/admin/gallery")).toBe(false);
  });
});

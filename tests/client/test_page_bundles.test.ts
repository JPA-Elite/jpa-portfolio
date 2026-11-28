import { describe, expect, it } from "vitest";
import { resolve_scripts, resolve_styles } from "@/lib/page-bundles";

describe("resolve_styles", () => {
  it("returns individual hashed styles without a bundle", () => {
    const assets = { "css/pages/styles.css": "css/pages/styles.11111111.css" };
    expect(resolve_styles("basic", assets)).toContain("css/pages/styles.11111111.css");
    expect(resolve_styles("basic", assets)).toContain("css/components/toast.css");
  });

  it("returns vendor styles plus a single hashed bundle", () => {
    const assets = {
      "css/pages/styles.css": "css/pages/styles.11111111.css",
      "css/pages/profile.css": "css/pages/profile.22222222.css",
      "css/themes.css": "css/themes.33333333.css",
      "css/components/toast.css": "css/components/toast.44444444.css",
      "css/components/socialfooter.css": "css/components/socialfooter.55555555.css",
      "css/components/modal.css": "css/components/modal.66666666.css",
      "css/components/name_edit_modal.css": "css/components/name_edit_modal.77777777.css",
      "css/components/confirm_modal.css": "css/components/confirm_modal.88888888.css",
      "css/components/chatbox.css": "css/components/chatbox.99999999.css",
      "css/spinners/loading_spinner.css": "css/spinners/loading_spinner.aaaaaaaa.css",
      "css/spinners/triple_loading.css": "css/spinners/triple_loading.bbbbbbbb.css",
      "css/bundles/basic.css": "css/bundles/basic.1234abcd.css",
    };
    expect(resolve_styles("basic", assets)).toEqual(["css/bundles/basic.1234abcd.css"]);
  });

  it("keeps vendor styles separate when a bundle exists", () => {
    const assets = {
      "css/pages/styles.css": "css/pages/styles.11111111.css",
      "css/pages/profile.css": "css/pages/profile.22222222.css",
      "css/themes.css": "css/themes.33333333.css",
      "css/components/toast.css": "css/components/toast.44444444.css",
      "css/components/socialfooter.css": "css/components/socialfooter.55555555.css",
      "css/components/modal.css": "css/components/modal.66666666.css",
      "css/components/name_edit_modal.css": "css/components/name_edit_modal.77777777.css",
      "css/components/confirm_modal.css": "css/components/confirm_modal.88888888.css",
      "css/components/chatbox.css": "css/components/chatbox.99999999.css",
      "css/spinners/loading_spinner.css": "css/spinners/loading_spinner.aaaaaaaa.css",
      "css/spinners/triple_loading.css": "css/spinners/triple_loading.bbbbbbbb.css",
      "css/bundles/vlog.css": "css/bundles/vlog.1234abcd.css",
      "css/pages/vlog.css": "css/pages/vlog.cccccccc.css",
      "css/components/media_skeleton.css": "css/components/media_skeleton.dddddddd.css",
      "css/components/searchbar.css": "css/components/searchbar.eeeeeeee.css",
      "css/components/pagination.css": "css/components/pagination.ffffffff.css",
    };
    const styles = resolve_styles("vlog", assets);
    expect(styles).toContain("css/plyr/plyr.css");
    expect(styles).toContain("css/bundles/vlog.1234abcd.css");
    expect(styles).not.toContain("css/pages/vlog.cccccccc.css");
  });
});

describe("resolve_scripts", () => {
  const common_js_assets: Record<string, string> = {
    "js/spinners/loading_spinner.js": "js/spinners/loading_spinner.11111111.js",
    "js/spinners/triple_loading.js": "js/spinners/triple_loading.11111111.js",
    "js/utils.js": "js/utils.11111111.js",
    "js/components/toast.js": "js/components/toast.11111111.js",
    "js/pages/base.js": "js/pages/base.11111111.js",
    "js/pages/admin/image-preview-modal.js": "js/pages/admin/image-preview-modal.11111111.js",
    "js/components/modal.js": "js/components/modal.11111111.js",
    "js/components/confirm_modal.js": "js/components/confirm_modal.11111111.js",
    "js/components/chatbox.js": "js/components/chatbox.11111111.js",
  };

  it("returns individual hashed scripts without a bundle", () => {
    const scripts = resolve_scripts("basic", common_js_assets);
    expect(scripts.map((entry) => entry.src)).toContain("js/pages/base.11111111.js");
  });

  it("returns vendor scripts plus a single hashed classic bundle", () => {
    const assets = {
      ...common_js_assets,
      "js/bundles/vlog.js": "js/bundles/vlog.1234abcd.js",
      "js/pages/vlog.js": "js/pages/vlog.11111111.js",
      "js/components/searchbar.js": "js/components/searchbar.11111111.js",
    };
    expect(resolve_scripts("vlog", assets)).toEqual([
      { src: "js/plyr/plyr.js", module: false },
      { src: "js/bundles/vlog.1234abcd.js", module: false },
    ]);
  });

  it("keeps vendor adminlte separate", () => {
    const assets = {
      ...common_js_assets,
      "js/bundles/admin_dashboard.js": "js/bundles/admin_dashboard.1234abcd.js",
      "js/components/toast.js": "js/components/toast.11111111.js",
      "js/pages/admin/image-preview-modal.js": "js/pages/admin/image-preview-modal.11111111.js",
      "js/pages/admin/video-preview-modal.js": "js/pages/admin/video-preview-modal.11111111.js",
      "js/pages/admin/confirm-delete-modal.js": "js/pages/admin/confirm-delete-modal.11111111.js",
      "js/pages/admin/layout.js": "js/pages/admin/layout.11111111.js",
    };
    const scripts = resolve_scripts("admin_dashboard", assets);
    expect(scripts[0]).toEqual({ src: "js/pages/admin/adminlte.js", module: false });
    expect(scripts[scripts.length - 1]).toEqual({
      src: "js/bundles/admin_dashboard.1234abcd.js",
      module: false,
    });
  });

  it("drops modules from individual output when a bundle exists", () => {
    const assets = {
      ...common_js_assets,
      "js/bundles/gallery.js": "js/bundles/gallery.1234abcd.js",
      "js/components/searchbar.js": "js/components/searchbar.11111111.js",
      "js/pages/gallery.js": "js/pages/gallery.22222222.js",
    };
    expect(resolve_scripts("gallery", assets).map((entry) => entry.src)).toEqual([
      "js/bundles/gallery.1234abcd.js",
    ]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLOSED_IMAGE_OVERLAY,
  use_site_overlays,
} from "@/stores/site-overlays";

const INITIAL = {
  image: { ...CLOSED_IMAGE_OVERLAY },
  confirm: {
    open: false,
    title: "Confirm",
    message: "Are you sure?",
    confirm_text: "Confirm",
    on_confirm: null,
    loading: false,
  },
  name_edit_open: false,
  comments_version: 0,
};

describe("use_site_overlays", () => {
  beforeEach(() => {
    use_site_overlays.setState(INITIAL);
  });

  it("opens the image overlay with the provided content", () => {
    use_site_overlays.getState().set_image({
      open: true,
      src: "/image.jpg",
      title: "Title",
      description: "Description",
      enable_comments: true,
      selected_id: "g-1",
    });

    const image = use_site_overlays.getState().image;
    expect(image.open).toBe(true);
    expect(image.src).toBe("/image.jpg");
    expect(image.enable_comments).toBe(true);
    expect(image.selected_id).toBe("g-1");
    expect(image.gallery).toEqual([]);
  });

  it("merges image patches and closes back to the default state", () => {
    use_site_overlays.getState().set_image({
      open: true,
      gallery: [{ src: "/a.jpg", title: "A", description: "" }],
      gallery_index: 0,
    });
    use_site_overlays.getState().set_image({ gallery_index: 1 });

    expect(use_site_overlays.getState().image.gallery_index).toBe(1);
    expect(use_site_overlays.getState().image.gallery).toHaveLength(1);

    use_site_overlays.getState().close_image();
    expect(use_site_overlays.getState().image).toEqual(CLOSED_IMAGE_OVERLAY);
  });

  it("opens the confirm overlay with defaults and a handler", async () => {
    const on_confirm = vi.fn();

    use_site_overlays.getState().open_confirm();

    let confirm = use_site_overlays.getState().confirm;
    expect(confirm.open).toBe(true);
    expect(confirm.title).toBe("Confirm");
    expect(confirm.message).toBe("Are you sure?");
    expect(confirm.confirm_text).toBe("Confirm");
    expect(confirm.on_confirm).toBeNull();

    use_site_overlays.getState().open_confirm({
      title: "Delete",
      message: "Remove this?",
      confirmText: "Remove",
      onConfirm: on_confirm,
    });

    confirm = use_site_overlays.getState().confirm;
    expect(confirm.title).toBe("Delete");
    expect(confirm.message).toBe("Remove this?");
    expect(confirm.confirm_text).toBe("Remove");
    expect(confirm.loading).toBe(false);

    await confirm.on_confirm?.();
    expect(on_confirm).toHaveBeenCalledTimes(1);
  });

  it("tracks the confirm loading flag and resets on close", () => {
    use_site_overlays.getState().open_confirm({ title: "Save" });
    use_site_overlays.getState().set_confirm_loading(true);
    expect(use_site_overlays.getState().confirm.loading).toBe(true);

    use_site_overlays.getState().close_confirm();

    const confirm = use_site_overlays.getState().confirm;
    expect(confirm.open).toBe(false);
    expect(confirm.loading).toBe(false);
    expect(confirm.on_confirm).toBeNull();
    expect(confirm.title).toBe("Confirm");
  });

  it("toggles the name edit overlay", () => {
    use_site_overlays.getState().set_name_edit_open(true);
    expect(use_site_overlays.getState().name_edit_open).toBe(true);

    use_site_overlays.getState().set_name_edit_open(false);
    expect(use_site_overlays.getState().name_edit_open).toBe(false);
  });

  it("increments the comments refresh version without touching the image", () => {
    use_site_overlays.getState().set_image({ open: true, selected_id: "g-1" });

    use_site_overlays.getState().refresh_comments();
    use_site_overlays.getState().refresh_comments();

    expect(use_site_overlays.getState().comments_version).toBe(2);
    expect(use_site_overlays.getState().image).toMatchObject({
      open: true,
      selected_id: "g-1",
    });
  });
});

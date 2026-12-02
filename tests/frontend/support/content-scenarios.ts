import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./test";
import {
  CONTENT_CONFIG,
  type ContentConfig,
  type ContentKind,
  card_like_response,
  click_confirm,
  click_without_overlay,
  close_edit_profile,
  comment_create_response,
  comment_delete_response,
  comment_like_response,
  expect_content_stats,
  open_comment_modal,
  open_content_page,
  open_edit_profile,
  stub_share_clipboard,
  stub_speech_recognition,
} from "./content-page";

const COMMENT_EMOJI_VALUE = "\u{1F60D}";

const expect_full_width = async (locator: Locator, width: number): Promise<void> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("element is not rendered");
  expect(Math.round(box.x)).toBe(0);
  expect(Math.round(box.width)).toBe(width);
};

const first_card_id = async (page: Page, config: ContentConfig): Promise<string> => {
  const id = await page.locator(config.itemSelector).first().getAttribute(config.idAttr);
  expect(id).toBeTruthy();
  return String(id);
};

export const register_content_page_tests = (kind: ContentKind): void => {
  const config = CONTENT_CONFIG[kind];
  const label = kind === "gallery" ? "gallery" : "vlog";

  test("matches search text in titles and descriptions", async ({ page }) => {
    await open_content_page(page, kind);

    const search = page.locator("#search-input");
    const items = page.locator(config.itemSelector);

    await search.fill(config.searchTerm);
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("search") === config.searchTerm),
      search.press("Enter"),
    ]);

    await expect(items).toHaveCount(1);
    await expect(items.locator(config.titleSelector)).toContainText(config.searchTitle);
    await expect_content_stats(page, config, 1, 1);

    await search.fill(config.descriptionTerm);
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("search") === config.descriptionTerm),
      search.press("Enter"),
    ]);

    await expect(items).toHaveCount(1);
    await expect(items.locator(config.titleSelector)).toContainText(config.descriptionTitle);
    await expect_content_stats(page, config, 1, 1);
  });

  test(`filters ${label} cards using a tag`, async ({ page }) => {
    await open_content_page(page, kind);

    await page.locator("#search-input").focus();
    await page.locator("#tags-input").evaluate((input, tag) => {
      (input as HTMLInputElement).value = tag;
    }, config.tag);

    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("tags") === config.tag),
      page.locator(".search-next").click(),
    ]);

    const items = page.locator(config.itemSelector);
    await expect(items).toHaveCount(config.tagItemCount);
    await expect_content_stats(page, config, 1, 1);

    for (let index = 0; index < config.tagItemCount; index += 1) {
      await expect(
        items.nth(index).locator(".tag").filter({ hasText: `#${config.tag}` }),
      ).toHaveCount(1);
    }
  });

  test("matches the page statistics with pagination and navigates pages", async ({ page }) => {
    await open_content_page(page, kind);

    const items = page.locator(config.itemSelector);
    await expect(items).toHaveCount(config.perPage);
    await expect_content_stats(page, config, 1, config.totalPages);

    const next = page.locator('.pagination a[href*="page=2"]');
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("page") === "2"),
      next.click(),
    ]);

    await expect(items).toHaveCount(config.perPage);
    await expect_content_stats(page, config, 2, config.totalPages);

    const previous = page.locator('.pagination a[href*="page=1"]');
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("page") === "1"),
      previous.click(),
    ]);

    await expect(items).toHaveCount(config.perPage);
    await expect_content_stats(page, config, 1, config.totalPages);
  });

  test(`opens every ${label} card in its modal`, async ({ page }) => {
    await open_content_page(page, kind);

    const cards = page.locator(config.itemSelector);
    const count = await cards.count();
    expect(count).toBe(config.perPage);

    const modal = page.locator("#imageModal");
    const modalImage = page.locator("#modalImage");
    const modalVideo = page.locator("#modalVideo");
    const caption = page.locator("#caption");

    for (let index = 0; index < count; index += 1) {
      const card = cards.nth(index);
      const title = (await card.locator(config.titleSelector).innerText()).trim();
      const opener = card.locator(config.cardOpenSelector);
      const imageSource = kind === "gallery" ? await opener.getAttribute("src") : null;

      await card.scrollIntoViewIfNeeded();
      await opener.click({ force: true });

      await expect(modal).toBeVisible();
      await expect(caption).toContainText(title);
      await expect(page.locator(".comment-section")).toBeVisible();

      if (kind === "gallery") {
        if (imageSource) {
          await expect(modalImage).toBeVisible();
          await expect(modalImage).toHaveAttribute("src", imageSource);
        }
      } else {
        const videoSource = await card.locator("video source").getAttribute("src");
        if (videoSource) {
          await expect(modalVideo).toHaveCSS("display", "block");
        }
      }

      await page.locator("#imageModal .close").click();
      await expect(modal).toBeHidden();
    }
  });

  test("keeps the modal media and comment panes full width on mobile", async ({ page }) => {
    const viewport_width = 390;
    await page.setViewportSize({ width: viewport_width, height: 844 });
    await open_comment_modal(page, kind);

    const pane = page.locator(".modal-content-container");
    const media = page.locator(kind === "gallery" ? "#modalImage" : "#modalVideo");
    const sections = [
      pane,
      page.locator(".comment-section"),
      page.locator(".comment-header"),
      page.locator(".comment-list"),
      page.locator(".comment-input"),
    ];

    await expect(media).toHaveCSS("width", `${viewport_width}px`);
    for (const section of sections) {
      await expect_full_width(section, viewport_width);
    }
  });

  test("toggles the card like button and updates the count", async ({ page }) => {
    await open_content_page(page, kind);

    const card = page.locator(config.itemSelector).first();
    const likeButton = card.locator(".like-btn").first();
    const likeCount = card.locator(".like-count").first();

    const baseCount = Number((await likeCount.innerText()).trim());

    const firstResponse = card_like_response(page, config);
    await likeButton.click();
    await firstResponse;

    await expect(likeButton).toHaveClass(/liked/);
    await expect(likeCount).toHaveText(String(baseCount + 1));

    const secondResponse = card_like_response(page, config);
    await likeButton.click();
    await secondResponse;

    await expect(likeButton).not.toHaveClass(/liked/);
    await expect(likeCount).toHaveText(String(baseCount));
  });

  test("copies the card share link", async ({ page }) => {
    await stub_share_clipboard(page);
    await open_content_page(page, kind);

    const card = page.locator(config.itemSelector).first();
    const shareButton = card.locator(".relay-btn");
    const label = shareButton.locator(".action-state-label");

    await expect(label).toHaveText(/^share$/i);
    await shareButton.click();

    await expect(label).toHaveText(/copied|shared/i);

    const copied = await page.evaluate(() => String(window.__copiedShareText ?? ""));
    expect(copied).toMatch(/^https?:\/\//);
    if (kind === "gallery") {
      expect(copied).toContain(config.path);
    } else {
      expect(copied).toContain("res.cloudinary.com");
    }

    await expect(label).toHaveText(/^share$/i, { timeout: 6000 });
  });

  test("creates, likes and removes an own comment", async ({ page }) => {
    const { title } = await open_comment_modal(page, kind);
    expect(title).not.toBe("");
    const configItems = page.locator(config.itemSelector);
    const firstId = await first_card_id(page, config);
    expect(firstId).not.toBe("");

    const commentList = page.locator(".comment-list");
    const countBefore = Number((await page.locator("#commentCount").innerText()).trim());
    const text = `Rendered ${kind} comment from Playwright`;

    await page.locator("#commentBox").fill(text);
    const createResponse = comment_create_response(page, config);
    await page.locator(".send-btn").click();
    await createResponse;

    const ownComment = page.locator('.comment-item[data-is-own="true"]').last();
    await expect(ownComment.locator(".comment-text")).toHaveText(text);
    await expect(page.locator("#commentCount")).toHaveText(String(countBefore + 1));
    await expect(commentList.locator(".comment-item")).toHaveCount(countBefore + 1);

    const likeButton = ownComment.locator(".like-btn");
    const likeCount = ownComment.locator(".like-count");
    await expect(likeCount).toHaveText("0");

    const likedResponse = comment_like_response(page, config);
    await likeButton.click();
    await likedResponse;
    await expect(likeButton).toHaveClass(/liked/);
    await expect(likeCount).toHaveText("1");

    const unlikedResponse = comment_like_response(page, config);
    await likeButton.click();
    await unlikedResponse;
    await expect(likeButton).not.toHaveClass(/liked/);
    await expect(likeCount).toHaveText("0");

    const commentId = await ownComment.getAttribute("data-comment-id");
    expect(commentId).toBeTruthy();

    await ownComment.locator(".comment-remove-btn").click();
    const deleteResponse = comment_delete_response(page, config, String(commentId));
    await click_confirm(page);
    await deleteResponse;

    await expect(page.locator(`.comment-item[data-comment-id="${commentId}"]`)).toHaveCount(0);
    await expect(page.locator("#commentCount")).toHaveText(String(countBefore));
  });

  test("opens the edit profile modal and posts the saved name and comment text", async ({
    page,
  }) => {
    await open_comment_modal(page, kind);

    await open_edit_profile(page);
    const editModal = page.locator("#nameEditModal");
    await close_edit_profile(page);

    await click_without_overlay(page.locator("#commenterEditBtn"));
    await expect(editModal).toHaveClass(/is-open/);

    await page.fill("#nameEditInput", "Playwright Tester");
    const saveResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/comment-username" &&
        response.request().method() === "POST",
    );

    await page.locator("#nameEditSaveBtn").click();
    await saveResponse;
    await expect(editModal).not.toHaveClass(/is-open/);

    const text = `Named ${kind} comment from Playwright`;
    const countBefore = Number((await page.locator("#commentCount").innerText()).trim());
    await page.fill("#commentBox", text);

    const createResponse = comment_create_response(page, config);
    await page.locator(".send-btn").click();
    await createResponse;

    const lastComment = page.locator(".comment-item").last();
    await expect(lastComment).toHaveAttribute("data-is-own", "true");
    await expect(lastComment.locator(".comment-author")).toHaveText("Playwright Tester");
    await expect(lastComment.locator(".comment-text")).toHaveText(text);
    await expect(page.locator("#commentCount")).toHaveText(String(countBefore + 1));

    const commentId = await lastComment.getAttribute("data-comment-id");
    await lastComment.locator(".comment-remove-btn").click();
    const deleteResponse = comment_delete_response(page, config, String(commentId));
    await click_confirm(page);
    await deleteResponse;
  });

  test("selects a preset avatar and removes it", async ({ page }) => {
    await open_comment_modal(page, kind);
    await open_edit_profile(page);

    const preview = page.locator("#avatarPreview");
    await expect(preview).toBeVisible();

    const preset = page.locator(
      '.avatar-presets__item[data-avatar-url$="avatar_blue.svg"]',
    );
    const presetResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/comment-avatar" &&
        response.request().method() === "POST",
    );
    await preset.click();
    await presetResponse;

    await expect(preview).toHaveAttribute("src", /avatar_blue\.svg/);
    await expect(preset).toHaveClass(/is-selected/);

    const removeResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/comment-avatar" &&
        response.request().method() === "DELETE",
    );
    await page.locator("#avatarRemoveBtn").click();
    await removeResponse;

    await expect(preview).toHaveAttribute("src", /user\.webp/);
  });

  test("uploads a profile photo from the avatar file input", async ({ page }) => {
    await open_comment_modal(page, kind);
    await open_edit_profile(page);

    const preview = page.locator("#avatarPreview");
    const upload_route = "**/api/comment-avatar/upload";
    let upload_body = "";

    await page.route(upload_route, async (route) => {
      upload_body = route.request().postData() ?? "";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "success",
          avatar_url: "/static/images/avatars/avatar_blue.svg",
        }),
      });
    });

    await page.locator("#avatarUploadInput").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64",
      ),
    });

    await expect(preview).toHaveAttribute("src", /avatar_blue\.svg/);
    await expect(page.locator("#avatarError")).toBeHidden();
    expect(upload_body).toContain('name="avatar_file"');
    expect(upload_body).toContain('filename="photo.png"');

    await page.unroute(upload_route);
    await close_edit_profile(page);
  });

  test("shows loading feedback while the profile photo uploads", async ({ page }) => {
    await open_comment_modal(page, kind);
    await open_edit_profile(page);

    const preview = page.locator("#avatarPreview");
    const uploadButton = page.locator("#avatarUploadBtn");
    const removeButton = page.locator("#avatarRemoveBtn");
    const uploadRoute = "**/api/comment-avatar/upload";

    let release_upload: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release_upload = resolve;
    });
    await page.route(uploadRoute, async (route) => {
      await gate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "success",
          avatar_url: "/static/images/avatars/avatar_pink.svg",
        }),
      });
    });

    await page.locator("#avatarUploadInput").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64",
      ),
    });

    await expect(uploadButton).toHaveClass(/is-loading/);
    await expect(uploadButton).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#avatarUploadInput")).toBeDisabled();
    await expect(removeButton).toBeDisabled();

    release_upload();
    await expect(preview).toHaveAttribute("src", /avatar_pink\.svg/);
    await expect(uploadButton).not.toHaveClass(/is-loading/);
    await expect(uploadButton).toHaveAttribute("aria-busy", "false");
    await expect(removeButton).toBeEnabled();

    await page.unroute(uploadRoute);
    await close_edit_profile(page);
  });

  test("shows loading feedback while the profile photo is removed", async ({ page }) => {
    await open_comment_modal(page, kind);
    await open_edit_profile(page);

    const preview = page.locator("#avatarPreview");
    const preset = page.locator('.avatar-presets__item[data-avatar-url$="avatar_green.svg"]');
    const presetResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/comment-avatar" &&
        response.request().method() === "POST",
    );
    await preset.click();
    await presetResponse;
    await expect(preview).toHaveAttribute("src", /avatar_green\.svg/);

    const removeButton = page.locator("#avatarRemoveBtn");
    const uploadButton = page.locator("#avatarUploadBtn");
    const avatarRoute = "**/api/comment-avatar";

    let release_remove: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release_remove = resolve;
    });
    await page.route(avatarRoute, async (route) => {
      if (route.request().method() !== "DELETE") {
        await route.continue();
        return;
      }
      await gate;
      await route.continue();
    });

    const removeResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/comment-avatar" &&
        response.request().method() === "DELETE",
    );
    await removeButton.click();

    await expect(removeButton).toHaveClass(/is-loading/);
    await expect(removeButton).toBeDisabled();
    await expect(removeButton).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#avatarUploadInput")).toBeDisabled();

    release_remove();
    await removeResponse;

    await expect(removeButton).not.toHaveClass(/is-loading/);
    await expect(removeButton).toBeEnabled();
    await expect(uploadButton).not.toHaveClass(/is-loading/);
    await expect(preview).toHaveAttribute("src", /user\.webp/);

    await page.unroute(avatarRoute);
    await close_edit_profile(page);
  });

  test("shows loading feedback while a preset avatar is selected", async ({ page }) => {
    await open_comment_modal(page, kind);
    await open_edit_profile(page);

    const preview = page.locator("#avatarPreview");
    const preset = page.locator('.avatar-presets__item[data-avatar-url$="avatar_blue.svg"]');
    const otherPreset = page.locator(
      '.avatar-presets__item[data-avatar-url$="avatar_green.svg"]',
    );
    const uploadButton = page.locator("#avatarUploadBtn");
    const removeButton = page.locator("#avatarRemoveBtn");
    const avatarRoute = "**/api/comment-avatar";

    let release_select: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release_select = resolve;
    });
    await page.route(avatarRoute, async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      await gate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "success",
          avatar_url: "/static/images/avatars/avatar_blue.svg",
        }),
      });
    });

    await preset.click();

    await expect(preset).toHaveClass(/is-loading/);
    await expect(preset).toBeDisabled();
    await expect(preset).toHaveAttribute("aria-busy", "true");
    await expect(otherPreset).toBeDisabled();
    await expect(uploadButton).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("#avatarUploadInput")).toBeDisabled();
    await expect(removeButton).toBeDisabled();

    release_select();

    await expect(preview).toHaveAttribute("src", /avatar_blue\.svg/);
    await expect(preset).not.toHaveClass(/is-loading/);
    await expect(preset).toHaveAttribute("aria-busy", "false");
    await expect(otherPreset).toBeEnabled();
    await expect(removeButton).toBeEnabled();

    await page.unroute(avatarRoute);
    await close_edit_profile(page);
  });

  test("shows loading feedback while a comment is sent", async ({ page }) => {
    await open_comment_modal(page, kind);

    const text = `Send loading ${kind} comment`;
    const sendButton = page.locator(".send-btn");
    const commentRoute = `**${config.commentBasePath}`;

    let release_send: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release_send = resolve;
    });
    await page.route(commentRoute, async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      await gate;
      await route.continue();
    });

    await page.fill("#commentBox", text);
    const createResponse = comment_create_response(page, config);
    await sendButton.click();

    await expect(sendButton).toHaveClass(/is-loading/);
    await expect(sendButton).toBeDisabled();
    await expect(sendButton).toHaveAttribute("aria-busy", "true");

    release_send();
    await createResponse;

    await expect(sendButton).not.toHaveClass(/is-loading/);
    await expect(sendButton).toBeEnabled();
    await expect(page.locator("#commentBox")).toHaveValue("");

    await page.unroute(commentRoute);

    const ownComment = page
      .locator('.comment-item[data-is-own="true"]')
      .filter({ hasText: text });
    const commentId = await ownComment.getAttribute("data-comment-id");
    await ownComment.locator(".comment-remove-btn").click();
    const deleteResponse = comment_delete_response(page, config, String(commentId));
    await click_confirm(page);
    await deleteResponse;
  });

  test("deletes all of the visitor's comments on the content", async ({ page }) => {
    await open_comment_modal(page, kind);

    for (const text of [`First bulk ${kind} comment`, `Second bulk ${kind} comment`]) {
      await page.fill("#commentBox", text);
      const createResponse = comment_create_response(page, config);
      await page.locator(".send-btn").click();
      await createResponse;
    }

    await expect(page.locator(".comment-item[data-is-own=\"true\"]")).toHaveCount(2);

    await open_edit_profile(page);
    const deleteAllButton = page.locator("#deleteAllCommentsBtn");
    await expect(deleteAllButton).toHaveCSS("text-align", "center");

    const deleteAllResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `${config.commentBasePath}/delete-all` &&
        response.request().method() === "DELETE",
    );
    await deleteAllButton.click();
    await click_confirm(page);
    await deleteAllResponse;

    await expect(page.locator("#commentCount")).toHaveText("0");
    await expect(page.locator(".comment-item")).toHaveCount(0);
    await expect(deleteAllButton).not.toHaveClass(/is-loading/);
    await expect(deleteAllButton).toBeEnabled();

    await close_edit_profile(page);
  });

  test("shows loading feedback while a comment like is saved", async ({ page }) => {
    await open_comment_modal(page, kind);

    const text = `Like loading ${kind} comment`;
    await page.locator("#commentBox").fill(text);
    const createResponse = comment_create_response(page, config);
    await page.locator(".send-btn").click();
    await createResponse;

    const ownComment = page
      .locator('.comment-item[data-is-own="true"]')
      .filter({ hasText: text });
    const likeButton = ownComment.locator(".like-btn");
    const likeRoute = `**${config.commentBasePath}/like`;

    let release_like: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release_like = resolve;
    });
    await page.route(likeRoute, async (route) => {
      await gate;
      await route.continue();
    });

    const likedResponse = comment_like_response(page, config);
    await likeButton.click();

    await expect(likeButton).toHaveClass(/is-loading/);
    await expect(likeButton).toBeDisabled();
    await expect(likeButton).toHaveAttribute("aria-busy", "true");
    await expect(likeButton.locator(".like-spinner")).toBeVisible();

    release_like();
    await likedResponse;

    await expect(likeButton).not.toHaveClass(/is-loading/);
    await expect(likeButton).toBeEnabled();
    await expect(ownComment.locator(".like-count")).toHaveText("1");

    await page.unroute(likeRoute);

    const commentId = await ownComment.getAttribute("data-comment-id");
    await ownComment.locator(".comment-remove-btn").click();
    const deleteResponse = comment_delete_response(page, config, String(commentId));
    await click_confirm(page);
    await deleteResponse;
  });

  test("shows the commenter profile when an avatar is clicked", async ({ page }) => {
    await open_comment_modal(page, kind);

    const text = `Profile ${kind} comment`;
    await page.locator("#commentBox").fill(text);
    const createResponse = comment_create_response(page, config);
    await page.locator(".send-btn").click();
    await createResponse;

    const ownComment = page
      .locator('.comment-item[data-is-own="true"]')
      .filter({ hasText: text });
    const author = (await ownComment.locator(".comment-author").innerText()).trim();
    const comment_avatar = await ownComment.locator(".comment-avatar").getAttribute("src");
    const profileCard = page.locator("#commentProfileCard");

    await ownComment.locator(".comment-avatar-btn").click();
    await expect(profileCard).toBeVisible();
    await expect(profileCard.locator(".comment-profile-card__name")).toHaveText(author);
    await expect(profileCard.locator(".comment-profile-card__avatar")).toHaveAttribute(
      "src",
      String(comment_avatar),
    );
    await expect(profileCard.locator(".comment-profile-card__edit")).toBeVisible();
    await expect(page.locator("#profilePhotoModal")).toBeVisible();

    const beforeResize = await profileCard.boundingBox();
    const resizeHandle = profileCard.locator(".comment-profile-card__resize");
    const handleBox = await resizeHandle.boundingBox();
    if (!beforeResize || !handleBox) throw new Error("profile modal is not rendered");
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox.x + handleBox.width / 2 + 60, handleBox.y + handleBox.height / 2 + 40);
    await page.mouse.up();
    const afterResize = await profileCard.boundingBox();
    expect(afterResize?.width ?? 0).toBeGreaterThan(beforeResize.width);
    expect(afterResize?.height ?? 0).toBeGreaterThan(beforeResize.height);

    await profileCard.locator(".comment-profile-card__close").click();
    await expect(profileCard).toHaveCount(0);
    await expect(page.locator("#profilePhotoModal")).toHaveCount(0);

    await page.locator("#commenterAvatarBtn").click();
    await expect(profileCard).toBeVisible();
    await expect(profileCard.locator(".comment-profile-card__avatar")).toBeVisible();

    await profileCard.locator(".comment-profile-card__close").click();
    await expect(profileCard).toHaveCount(0);

    const commentId = await ownComment.getAttribute("data-comment-id");
    await ownComment.locator(".comment-remove-btn").click();
    const deleteResponse = comment_delete_response(page, config, String(commentId));
    await click_confirm(page);
    await deleteResponse;
  });

  test("inserts an emoji and a speech transcript into the comment box", async ({ page }) => {
    await stub_speech_recognition(page);
    await open_comment_modal(page, kind);

    const commentBox = page.locator("#commentBox");
    const emojiToggle = page.locator("#commentEmojiToggle");
    const emojiPicker = page.locator("#commentEmojiPicker");
    const micToggle = page.locator("#commentMicToggle");

    await emojiToggle.click();
    await expect(emojiPicker).toBeVisible();
    await emojiPicker.locator("button", { hasText: COMMENT_EMOJI_VALUE }).first().click();
    await expect(commentBox).toHaveValue(new RegExp(COMMENT_EMOJI_VALUE));

    await expect(micToggle).toBeVisible();
    await micToggle.click();
    await expect(commentBox).toHaveValue(new RegExp(`${COMMENT_EMOJI_VALUE} Mock voice transcript`));

    await commentBox.fill("");
  });
};

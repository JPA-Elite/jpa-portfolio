import type { Page } from "@playwright/test";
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

const create_comment_via_api = async (
  page: Page,
  config: ContentConfig,
  contentId: string,
  text: string,
): Promise<string | null> => {
  const response = await page.request.post(config.commentBasePath, {
    data: { [config.idParam]: contentId, author_name: "You", text },
  });
  if (!response.ok()) {
    return null;
  }
  const payload = (await response.json()) as Record<string, unknown>;
  const commentId = payload.comment_id ?? payload._id ?? payload.id;
  return commentId ? String(commentId) : null;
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

  test("deletes all own comments from the edit profile modal", async ({ page }) => {
    const opened = await open_comment_modal(page, kind);
    const firstId = await first_card_id(page, config);

    await create_comment_via_api(page, config, firstId, `Cleanup ${kind} comment one`);
    await create_comment_via_api(page, config, firstId, `Cleanup ${kind} comment two`);

    await page.goto(config.path, { waitUntil: "domcontentloaded" });
    await expect(page.locator(config.itemSelector).first()).toBeVisible();
    await page.locator(config.itemSelector).first().locator(".comment-btn").click();
    await expect(page.locator("#imageModal")).toBeVisible();
    await expect(page.locator(".comment-skeleton-list")).toHaveCount(0);

    const ownSelector = '.comment-item[data-is-own="true"]';
    const ownCount = await page.locator(ownSelector).count();
    const totalCount = await page.locator(".comment-item").count();
    const otherCount = totalCount - ownCount;
    expect(ownCount).toBeGreaterThan(0);
    expect(opened.title).not.toBe("");

    await open_edit_profile(page);

    const deleteResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `${config.commentBasePath}/delete-all` &&
        response.request().method() === "DELETE"
      );
    });

    await page.locator("#deleteAllCommentsBtn").click();
    await click_confirm(page);
    await deleteResponse;

    await expect(page.locator("#nameEditModal")).not.toHaveClass(/is-open/);
    await expect(page.locator(ownSelector)).toHaveCount(0);
    await expect(page.locator(".comment-item")).toHaveCount(otherCount);
    await expect(page.locator("#commentCount")).toHaveText(String(otherCount));
  });
};

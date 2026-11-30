import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export type ContentKind = "gallery" | "vlog";

export type ContentConfig = {
  path: string;
  itemSelector: string;
  titleSelector: string;
  cardOpenSelector: string;
  statSelector: string;
  commentBasePath: string;
  likeBasePath: string;
  idAttr: string;
  idParam: string;
  perPage: number;
  totalItems: number;
  totalPages: number;
  tag: string;
  tagItemCount: number;
  searchTerm: string;
  descriptionTerm: string;
  searchTitle: string;
  descriptionTitle: string;
};

export const CONTENT_CONFIG: Record<ContentKind, ContentConfig> = {
  gallery: {
    path: "/gallery",
    itemSelector: ".gallery-item",
    titleSelector: ".gallery-title",
    cardOpenSelector: ".gallery-image",
    statSelector: ".gallery-stat-card__value",
    commentBasePath: "/api/gallery-comments",
    likeBasePath: "/api/gallery-like",
    idAttr: "data-gallery-id",
    idParam: "gallery_id",
    perPage: 6,
    totalItems: 19,
    totalPages: 4,
    tag: "christmas",
    tagItemCount: 2,
    searchTerm: "Christmas Celebration",
    descriptionTerm: "Capturing a moment outside",
    searchTitle: "Christmas Celebration",
    descriptionTitle: "Christmas Celebration",
  },
  vlog: {
    path: "/vlog",
    itemSelector: ".video-item",
    titleSelector: ".video-title",
    cardOpenSelector: ".comment-btn",
    statSelector: ".vlog-stat-card__value",
    commentBasePath: "/api/vlog-comments",
    likeBasePath: "/api/vlog-like",
    idAttr: "data-vlog-id",
    idParam: "vlog_id",
    perPage: 3,
    totalItems: 14,
    totalPages: 5,
    tag: "dance",
    tagItemCount: 2,
    searchTerm: "Pranking Our Housemate",
    descriptionTerm: "first to arrive back at the house",
    searchTitle: "Pranking Our Housemate",
    descriptionTitle: "Pranking Our Housemate",
  },
};

export const open_content_page = async (page: Page, kind: ContentKind): Promise<ContentConfig> => {
  const config = CONTENT_CONFIG[kind];
  const counts_ready = page
    .waitForResponse(
      (response) =>
        response.url().includes(`${config.likeBasePath}/counts/batch`) &&
        response.request().method() === "GET",
      { timeout: 10000 },
    )
    .catch(() => null);
  await page.goto(config.path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(config.itemSelector).first()).toBeVisible();
  await expect(page.locator("#pageLoadingOverlay")).toBeHidden();
  await counts_ready;
  return config;
};

export const expect_content_stats = async (
  page: Page,
  config: ContentConfig,
  currentPage: number,
  totalPages: number,
): Promise<void> => {
  const stats = page.locator(config.statSelector);
  await expect(stats.nth(0)).toHaveText(String(currentPage));
  await expect(stats.nth(1)).toHaveText(String(totalPages));
  await expect(page.locator(".pagination-count")).toHaveText(`Page ${currentPage} of ${totalPages}`);
};

export const open_comment_modal = async (
  page: Page,
  kind: ContentKind,
  cardIndex = 0,
): Promise<{ card: Locator; title: string }> => {
  const config = CONTENT_CONFIG[kind];
  await open_content_page(page, kind);

  const card = page.locator(config.itemSelector).nth(cardIndex);
  await card.scrollIntoViewIfNeeded();
  const title = (await card.locator(config.titleSelector).innerText()).trim();

  await card.locator(".comment-btn").click();

  await expect(page.locator("#imageModal")).toBeVisible();
  await expect(page.locator(".comment-section")).toBeVisible();
  await expect(page.locator(".comment-skeleton-list")).toHaveCount(0);

  return { card, title };
};

export const click_without_overlay = async (locator: Locator): Promise<void> => {
  await locator.evaluate((element) => (element as HTMLElement).click());
};

export const open_edit_profile = async (page: Page): Promise<Locator> => {
  await click_without_overlay(page.locator("#commentHeaderEditBtn"));

  const modal = page.locator("#nameEditModal");
  await expect(modal).toHaveClass(/is-open/);
  await expect(modal).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("#avatarPreview")).toBeVisible();

  return modal;
};

export const close_edit_profile = async (page: Page): Promise<void> => {
  await page.locator("#nameEditModal .name-edit-modal__close").click();
  await expect(page.locator("#nameEditModal")).not.toHaveClass(/is-open/);
};

export const click_confirm = async (page: Page): Promise<void> => {
  const modal = page.locator("#confirmModal");
  await expect(modal).toHaveClass(/is-open/);
  await page.locator("#confirmModalConfirmBtn").click();
};

export const stub_share_clipboard = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    window.__copiedShareText = "";

    window.prompt = function (message, value) {
      window.__copiedShareText = value || "";
      return value || "";
    };

    try {
      Object.defineProperty(navigator, "share", {
        value: undefined,
        configurable: true,
      });
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            window.__copiedShareText = text;
          },
        },
        configurable: true,
      });
    } catch {
      window.__copiedShareText = "";
    }
  });
};

export const stub_speech_recognition = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    class MockSpeechRecognition {
      lang = "en-US";
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;

      start(): void {
        setTimeout(() => {
          if (this.onresult) {
            this.onresult({
              results: [[{ transcript: "Mock voice transcript" }]],
            });
          }
          if (this.onend) {
            this.onend();
          }
        }, 0);
      }

      stop(): void {
        if (this.onend) {
          this.onend();
        }
      }
    }

    Object.defineProperty(window, "SpeechRecognition", {
      value: MockSpeechRecognition,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      value: MockSpeechRecognition,
      configurable: true,
      writable: true,
    });
  });
};

export const open_image_modal_for_comment = open_comment_modal;

export const comment_like_response = (page: Page, config: ContentConfig) => {
  return page.waitForResponse(
    (response) =>
      response.url().includes(`${config.commentBasePath}/like`) &&
      response.request().method() === "POST",
  );
};

export const comment_create_response = (page: Page, config: ContentConfig) => {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === config.commentBasePath && response.request().method() === "POST";
  });
};

export const comment_delete_response = (page: Page, config: ContentConfig, commentId: string) => {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === `${config.commentBasePath}/${commentId}` &&
      response.request().method() === "DELETE"
    );
  });
};

export const card_like_response = (page: Page, config: ContentConfig) => {
  return page.waitForResponse(
    (response) =>
      response.url().includes(config.likeBasePath) && response.request().method() === "POST",
  );
};

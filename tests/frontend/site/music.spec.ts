import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";
import {
  MUSIC_CONFIG,
  active_track_id,
  open_music_page,
  select_track,
  stub_music_environment,
  track_title,
  wait_for_music_list,
  wait_for_music_vote,
} from "../support/music-page";

test.describe("Music page", () => {
  test.describe.configure({ timeout: 60000 });

  test("renders the first page of tracks, categories, and pagination", async ({
    page,
    console_problems,
  }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    await expect(page.locator("#music-header")).toHaveText(
      `My Tracks (${MUSIC_CONFIG.totalTracks} songs)`,
    );
    await expect(page.locator(".music-item")).toHaveCount(MUSIC_CONFIG.perPage);
    await expect(page.locator("#pageInfo")).toHaveText(`Page 1 of ${MUSIC_CONFIG.totalPages}`);
    await expect(page.locator(".music-item .like-btn")).toHaveCount(MUSIC_CONFIG.perPage);
    await expect(page.locator(".music-item .dislike-btn")).toHaveCount(MUSIC_CONFIG.perPage);
    await expect(page.locator("#categoryTabs .category-tag").first()).toContainText("All");

    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a hashed css bundle", async ({ page }) => {
    await page.goto(MUSIC_CONFIG.path, { waitUntil: "domcontentloaded" });
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });

  test("toggles like and dislike votes and updates the counts", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const item = page.locator(".music-item").first();
    const like = item.locator(".like-btn");
    const dislike = item.locator(".dislike-btn");
    const likeCount = like.locator(".vote-count");
    const dislikeCount = dislike.locator(".vote-count");

    const baseLike = Number((await likeCount.innerText()).trim());
    const baseDislike = Number((await dislikeCount.innerText()).trim());

    const voteResponse = wait_for_music_vote(page);
    await like.click();
    await voteResponse;
    await expect(like).toHaveClass(/voted/);
    await expect(likeCount).toHaveText(String(baseLike + 1));

    const dislikeResponse = wait_for_music_vote(page);
    await dislike.click();
    await dislikeResponse;
    await expect(dislike).toHaveClass(/voted/);
    await expect(like).not.toHaveClass(/voted/);
    await expect(likeCount).toHaveText(String(baseLike));
    await expect(dislikeCount).toHaveText(String(baseDislike + 1));

    const resetResponse = wait_for_music_vote(page);
    await dislike.click();
    await resetResponse;
    await expect(dislike).not.toHaveClass(/voted/);
    await expect(dislikeCount).toHaveText(String(baseDislike));
  });

  test("filters tracks by category and shows an empty category state", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    await page.locator("#categoryToggle").click();
    const emptyCategory = page.locator(
      `.category-tag[data-category="${MUSIC_CONFIG.emptyCategory}"]`,
    );
    await expect(emptyCategory).toBeVisible();

    const listResponse = wait_for_music_list(page, (url) =>
      url.searchParams.has("category"),
    );
    await emptyCategory.click();
    await listResponse;

    await expect(emptyCategory).toHaveClass(/active/);
    await expect(page.locator(".empty-category-state")).toContainText(
      `There is no music in ${MUSIC_CONFIG.emptyCategory}`,
    );
    await expect(page.locator(".music-item")).toHaveCount(0);

    await page.locator("#categoryToggle").click();
    const allResponse = wait_for_music_list(page, (url) => !url.searchParams.has("category"));
    await page.locator('.category-tag[data-category="All"]').click();
    await allResponse;
    await expect(page.locator(".music-item")).toHaveCount(MUSIC_CONFIG.perPage);
  });

  test("searches titles, handles no results and clears the query", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const search = page.locator("#navbarSearch");
    await search.focus();
    await search.fill(MUSIC_CONFIG.searchTitle);

    const searchResponse = wait_for_music_list(page, (url) => url.searchParams.has("search"));
    await search.press("Enter");
    await searchResponse;

    await expect(page).toHaveURL(/search=sur(\+|%20)luv/i);
    await expect(page.locator(".music-item")).toHaveCount(1);
    await expect(page.locator(".music-item .title")).toHaveText(MUSIC_CONFIG.searchTitle);

    await search.fill(MUSIC_CONFIG.emptySearch);
    const emptyResponse = wait_for_music_list(page, (url) =>
      (url.searchParams.get("search") ?? "").includes("not-a-real-track"),
    );
    await search.press("Enter");
    await emptyResponse;

    await expect(page.locator(".music-item")).toHaveCount(0);
    await expect(page.locator(".no-results")).toContainText("No songs found");

    const clearResponse = wait_for_music_list(page, (url) => !url.searchParams.has("search"));
    await page.locator(".clear-icon").click();
    await clearResponse;

    await expect(search).toHaveValue("");
    await expect(page.locator(".music-item")).toHaveCount(MUSIC_CONFIG.perPage);
  });

  test("hydrates the page and search from the URL", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page, "/music?search=sur%20luv&page=1");

    await expect(page.locator("#navbarSearch")).toHaveValue("sur luv");
    await expect(page.locator(".music-item")).toHaveCount(1);
    await expect(page.locator(".music-item .title")).toHaveText(MUSIC_CONFIG.searchTitle);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 of 1");
  });

  test("navigates through the music pagination", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const next = page.locator(".page-btn").last();
    const previous = page.locator(".page-btn").first();
    await expect(previous).toBeDisabled();

    const pageTwoResponse = wait_for_music_list(page, (url) => url.searchParams.get("page") === "2");
    await next.click();
    await pageTwoResponse;

    await expect(page.locator(".music-item")).toHaveCount(MUSIC_CONFIG.perPage);
    await expect(page.locator("#pageInfo")).toHaveText(`Page 2 of ${MUSIC_CONFIG.totalPages}`);
    await expect(page).toHaveURL(/page=2/);

    const pageThreeResponse = wait_for_music_list(page, (url) => url.searchParams.get("page") === "3");
    await next.click();
    await pageThreeResponse;

    await expect(page.locator(".music-item")).toHaveCount(8);
    await expect(page.locator("#pageInfo")).toHaveText(`Page 3 of ${MUSIC_CONFIG.totalPages}`);
    await expect(next).toBeDisabled();

    const backResponse = wait_for_music_list(page, (url) => url.searchParams.get("page") === "2");
    await previous.click();
    await backResponse;
    await expect(page.locator("#pageInfo")).toHaveText(`Page 2 of ${MUSIC_CONFIG.totalPages}`);
  });

  test("selects a track and toggles playback controls", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const item = await select_track(page, 0);
    const title = await track_title(page, 0);
    await expect(item).toHaveClass(/active/);
    await expect(page.locator("#playerNowPlaying")).toContainText(title);
    await expect(page.locator("#playPauseBtn")).toHaveAttribute("aria-label", "Pause");

    const trackId = await active_track_id(page);
    expect(trackId).toBeTruthy();

    await page.locator("#playPauseBtn").click();
    await expect(page.locator("#playPauseBtn")).toHaveAttribute("aria-label", "Play");

    await page.locator("#playPauseBtn").click();
    await expect(page.locator("#playPauseBtn")).toHaveAttribute("aria-label", "Pause");

    const beforeNext = await active_track_id(page);
    await page.locator('.controls [title="Next"]').click();
    await expect
      .poll(() => page.locator(".music-item.active").count())
      .toBeGreaterThan(0);
    const afterNext = await active_track_id(page);
    expect(afterNext).not.toBe(beforeNext);

    await page.locator("#volumeSlider").fill("40");
    await expect(page.locator("#volumePercentage")).toHaveText("40%");
  });

  test("opens lyrics for the selected track and closes the modal", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const title = await track_title(page, 0);
    await select_track(page, 0);

    await page.locator("#lyricsBtn").click();
    const modal = page.locator("#lyricsModal");
    await expect(modal).toHaveClass(/is-open/);
    await expect(modal).toHaveAttribute("aria-hidden", "false");
    await expect(page.locator("#lyricsModalTitle")).toHaveText(title);
    await expect(page.locator("#lyricsModalContent")).toContainText(
      "No lyrics added for this song yet.",
    );

    await page.locator("#lyricsCloseBtn").click();
    await expect(modal).not.toHaveClass(/is-open/);
    await expect(modal).toHaveAttribute("aria-hidden", "true");
  });

  test("downloads the current track and copies its link", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    await select_track(page, 0);

    await page.locator("#downloadBtn").click();
    const confirm = page.locator("#confirmModal");
    await expect(confirm).toHaveClass(/is-open/);
    await page.locator("#confirmModalConfirmBtn").click();

    await expect
      .poll(async () => (await page.evaluate(() => window.__openedMusicUrls ?? [])).length)
      .toBe(1);
    const opened = await page.evaluate(() => window.__openedMusicUrls ?? []);
    expect(opened[0]).toContain("/api/download_song?url=");
    expect(opened[0]).toContain("res.cloudinary.com");

    await page.locator("#copyLinkBtn").click();
    await expect
      .poll(() => page.evaluate(() => String(window.__copiedMusicLink ?? "")))
      .toContain("res.cloudinary.com");
  });

  test("applies visualizer settings and closes the panel", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const panel = page.locator("#visualizerSettingsPanel");
    await page.locator("#visualizerSettingsBtn").click();
    await expect(panel).toHaveClass(/open/);
    await expect(panel).toHaveAttribute("aria-hidden", "false");

    const cyberpunk = page.locator('#visualizerModes button[data-mode="Cyberpunk"]');
    await cyberpunk.click();
    await expect(cyberpunk).toHaveClass(/active/);
    await expect(page.locator("#vizBars")).toHaveValue("110");

    await page.locator("#vizBars").fill("64");
    await expect(page.locator("#vizBars")).toHaveValue("64");

    await page.locator("#visualizerCloseBtn").click();
    await expect(panel).not.toHaveClass(/open/);
    await expect(panel).toHaveAttribute("aria-hidden", "true");
  });

  test("minimizes and restores the track list", async ({ page }) => {
    await stub_music_environment(page);
    await open_music_page(page);

    const main = page.locator("#musicMain");
    const tab = page.locator("#musicListTab");
    await tab.click();
    await expect(main).toHaveClass(/music-list-hidden/);
    await expect(tab).toHaveAttribute("title", "Maximize sidebar");
    await expect(tab).toHaveAttribute("aria-expanded", "false");

    await tab.click();
    await expect(main).not.toHaveClass(/music-list-hidden/);
    await expect(tab).toHaveAttribute("title", "Minimize sidebar");
    await expect(tab).toHaveAttribute("aria-expanded", "true");
  });

  test.describe("mobile", () => {
    test.use({ viewport: { width: 480, height: 900 } });

    test("toggles the mobile sidebar, media submenu, categories and fullscreen", async ({
      page,
    }) => {
      await stub_music_environment(page);
      await open_music_page(page);

      const sidebarToggle = page.locator("#navbarToggle");
      const sidebar = page.locator("#sidebar");
      await expect(sidebarToggle).toBeVisible();

      await sidebarToggle.click();
      await expect(sidebar).toHaveClass(/active/);
      await expect(sidebarToggle).toHaveClass(/active/);

      await page.locator(".mobile-media-toggle").click();
      await expect(page.locator(".mobile-media-dropdown")).toHaveClass(/is-open/);

      await sidebarToggle.click();
      await expect(sidebar).not.toHaveClass(/active/);
      await expect(sidebarToggle).not.toHaveClass(/active/);

      await page.locator("#categoryToggle").click();
      await expect(page.locator("#categoryTabs")).not.toHaveClass(
        /category-tabs--collapsed/,
      );

      const emptyCategory = page.locator(
        `.category-tag[data-category="${MUSIC_CONFIG.emptyCategory}"]`,
      );
      const response = wait_for_music_list(page, (url) =>
        url.searchParams.has("category"),
      );
      await emptyCategory.click();
      await response;
      await expect(page.locator(".empty-category-state")).toContainText(
        `There is no music in ${MUSIC_CONFIG.emptyCategory}`,
      );

      const fullscreen = page.locator("#fullscreenBtn");
      await fullscreen.click();
      await expect(page.locator("body")).toHaveClass(/music-mobile-fullscreen/);
      await expect(page.locator("#albumSection")).toHaveClass(/fullscreen-mobile/);
      await expect(fullscreen).toHaveAttribute("aria-pressed", "true");

      await fullscreen.click();
      await expect(page.locator("body")).not.toHaveClass(/music-mobile-fullscreen/);
      await expect(page.locator("#albumSection")).not.toHaveClass(/fullscreen-mobile/);
      await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
    });
  });
});

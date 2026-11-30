import type { Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  close_toast,
  confirm_delete,
  MOCK_IMAGE,
  open_admin_page,
  toast_message,
  upload_image,
} from "../support/admin-page";

const PAGE_PATH = "/admin/music";

const MOCK_AUDIO = {
  name: "mock-track.mp3",
  mimeType: "audio/mpeg",
  buffer: Buffer.from("mock-audio-content"),
};

type MusicRow = {
  _id: string;
  title: string;
  artist: string;
  category: string;
  lyrics: string;
  url: string;
  image: string;
};

type MusicState = {
  rows: MusicRow[];
  last_url: string;
  add_payload: string;
  update_payload: string;
};

const build_rows = (count = 12): MusicRow[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `pw-music-${String(index + 1).padStart(2, "0")}`,
    title: `Track ${index + 1}`,
    artist: "Playwright Artist",
    category: index % 2 === 0 ? "Pop" : "Chill",
    lyrics: `Lyrics for track ${index + 1}`,
    url: "https://example.com/track.mp3",
    image: "https://example.com/cover.png",
  }));

const filter_rows = (rows: MusicRow[], search: string): MusicRow[] => {
  const needle = search.toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.title, row.artist, row.category, row.lyrics].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  );
};

const sort_rows = (rows: MusicRow[], order: string): MusicRow[] => {
  const sorted = [...rows].sort((left, right) => left._id.localeCompare(right._id));
  return order === "asc" ? sorted : sorted.reverse();
};

const json = async (route: import("@playwright/test").Route, body: unknown): Promise<void> => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
};

const install_mocks = async (page: Page, rows: MusicRow[] = build_rows()): Promise<MusicState> => {
  const state: MusicState = {
    rows: [...rows],
    last_url: "",
    add_payload: "",
    update_payload: "",
  };

  await page.route("**/admin/api/music-list**", async (route) => {
    const url = new URL(route.request().url());
    state.last_url = url.toString();
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
    const page_number = Number(url.searchParams.get("page") ?? "1");
    const per_page = Number(url.searchParams.get("per_page") ?? "10");
    const filtered = sort_rows(
      filter_rows(state.rows, String(url.searchParams.get("search") ?? "").trim()),
      order,
    );
    const start = (page_number - 1) * per_page;
    await json(route, {
      music: filtered.slice(start, start + per_page),
      total_music: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
    });
  });

  await page.route("**/admin/api/add-music", async (route) => {
    state.add_payload = route.request().postData() ?? "";
    state.rows.push({
      _id: "pw-music-added",
      title: "Playwright Track",
      artist: "Playwright Artist",
      category: "Pop",
      lyrics: "Added lyrics",
      url: "https://example.com/song.mp3",
      image: "https://example.com/cover.png",
    });
    await json(route, { message: "Music added successfully." });
  });

  await page.route("**/admin/api/update-music/**", async (route) => {
    state.update_payload = route.request().postData() ?? "";
    await json(route, { message: "Music updated successfully." });
  });

  await page.route("**/admin/api/delete-music/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Music deleted successfully." });
  });

  return state;
};

const open_music = async (page: Page, rows?: MusicRow[]): Promise<MusicState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#musicTableBody tr").first()).not.toContainText("Loading");
  return state;
};

test.describe("Admin music", () => {
  test("renders seeded-style rows and pagination", async ({ page }) => {
    await open_music(page);

    await expect(page.getByRole("heading", { name: "Music" })).toBeVisible();
    await expect(page.locator("#musicTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#musicTableBody")).toContainText("Track 12");
    await expect(page.locator("#musicTableBody")).toContainText("Playwright Artist");
    await expect(page.locator("#musicTableBody")).toContainText("Pop");
  });

  test("paginates, searches, and changes rows per page and order", async ({ page }) => {
    const state = await open_music(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#musicTableBody tr")).toHaveCount(2);

    await page.locator("#searchInput").fill("Track 7");
    await expect(page.locator("#musicTableBody tr")).toHaveCount(1);
    await expect(page.locator("#musicTableBody")).toContainText("Track 7");

    await page.locator("#searchInput").fill("");
    await page.locator("#perPageSelect").selectOption("5");
    await expect(page.locator("#musicTableBody tr")).toHaveCount(5);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 3");

    await page.locator("#orderSelect").selectOption("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("page")).toBe("1");
  });

  test("validates the add form before sending", async ({ page }) => {
    await open_music(page);
    await page.getByRole("button", { name: /Add Music/ }).click();
    await expect(page.locator("#addMusicModal")).toHaveClass(/show/);

    await page.locator("#addMusicBtn").click();
    await expect(toast_message(page)).toContainText("All fields are required.");
    await expect(page.locator("#addMusicModal")).toHaveClass(/show/);

    await page.locator("#addTitle").fill("Playwright Track");
    await page.locator("#addArtist").fill("Playwright Artist");
    await page.locator("#addMusicBtn").click();
    await expect(toast_message(page)).toContainText("All fields are required.");

    await upload_image(page.locator("#addImageFile"));
    await page.locator("#addMusicBtn").click();
    await expect(toast_message(page)).toContainText("Please select a music file.");
    await expect(page.locator("#addMusicModal")).toHaveClass(/show/);
  });

  test("adds a track from a URL", async ({ page }) => {
    const state = await open_music(page);
    await page.getByRole("button", { name: /Add Music/ }).click();

    await page.locator("#addTitle").fill("Playwright Track");
    await page.locator("#addArtist").fill("Playwright Artist");
    await page.locator("#addCategory").selectOption("Pop");
    await page.locator("#addLyrics").fill("Added lyrics");
    await page.locator("#addMusicSourceToggle").check();
    await expect(page.locator("#addMusicUrlGroup")).toBeVisible();
    await expect(page.locator("#addMusicFileGroup")).toBeHidden();
    await page.locator("#addMusicUrl").fill("https://example.com/song.mp3");
    await upload_image(page.locator("#addImageFile"));
    await page.locator("#addMusicBtn").click();

    await expect(toast_message(page)).toContainText("Music added successfully.");
    await expect(page.locator("#addMusicModal")).not.toHaveClass(/show/);
    expect(state.add_payload).toContain("Playwright Track");
    expect(state.add_payload).toContain("music_source_type");
    expect(state.add_payload).toContain("https://example.com/song.mp3");
    expect(state.rows).toHaveLength(13);
  });

  test("edits a track and sends the updated values", async ({ page }) => {
    const state = await open_music(page);

    await page
      .locator("#musicTableBody tr")
      .first()
      .getByRole("button", { name: /Edit/ })
      .click();

    const modal = page.locator("#editModal_1_0");
    await expect(modal).toHaveClass(/show/);
    const title = modal.locator("input[id^='editTitle_']");
    await expect(title).toHaveValue("Track 12");
    await title.fill("Playwright Updated Track");
    await modal.locator("button[id^='editMusicBtn_']").click();

    await expect(toast_message(page)).toContainText("Music updated successfully.");
    expect(state.update_payload).toContain("Playwright Updated Track");
    await expect(modal).not.toHaveClass(/show/);
    await close_toast(page);
  });

  test("deletes a track after confirmation and cancels safely", async ({ page }) => {
    const state = await open_music(page);
    await page.locator("#musicTableBody .music-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await expect(page.locator("#deleteConfirmModalBody")).toContainText("Track 12");
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);
    expect(state.rows).toHaveLength(12);

    await page.locator("#musicTableBody .music-delete-btn").first().click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Music deleted successfully.");
    await expect(page.locator("#musicTableBody")).not.toContainText("Track 12");
    expect(state.rows).toHaveLength(11);
  });

  test("toggles track preview playback", async ({ page }) => {
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = function play() {
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function pause() {
        return undefined;
      };
    });
    await open_music(page);

    const button = page
      .locator("#musicTableBody tr")
      .first()
      .locator("button[id^='previewBtn_']");
    await button.click();
    await expect(button).toContainText("Stop");

    await button.click();
    await expect(button).toContainText("Play");
  });

  test("opens the image preview from a row thumbnail", async ({ page }) => {
    await open_music(page);
    await page.locator("#musicTableBody img").first().click();

    await expect(page.locator("#adminImagePreviewModal")).toHaveClass(/show/);
    await expect(page.locator("#adminImagePreviewTitle")).toHaveText("Music Image");
  });

  test("shows error and empty states", async ({ page }) => {
    await page.route("**/admin/api/music-list**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#musicTableBody")).toContainText("Error loading data");

    await page.unroute("**/admin/api/music-list**");
    await page.route("**/admin/api/music-list**", async (route) => {
      await json(route, { music: [], total_music: 0, total_pages: 0 });
    });
    await page.reload();
    await expect(page.locator("#musicTableBody")).toContainText("No music found");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final track on a page", async ({ page }) => {
    const state = await open_music(page, build_rows(11));

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#musicTableBody tr")).toHaveCount(1);

    await page.locator("#musicTableBody .music-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#musicTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_music(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});

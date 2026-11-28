import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const MUSIC_CONFIG = {
  path: "/music",
  totalTracks: 28,
  perPage: 10,
  totalPages: 3,
  searchTitle: "SUR LUV",
  emptySearch: "not-a-real-track",
  emptyCategory: "Rock",
};

const MUSIC_MEDIA_STUB = (): void => {
  window.__copiedMusicLink = "";
  window.__openedMusicUrls = [];

  Object.defineProperty(HTMLMediaElement.prototype, "paused", {
    configurable: true,
    get() {
      return this.__mockPaused !== false;
    },
  });

  Object.defineProperty(HTMLMediaElement.prototype, "duration", {
    configurable: true,
    get() {
      return this.__mockDuration ?? 200;
    },
  });

  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
    configurable: true,
    get() {
      return this.__mockCurrentTime ?? 0;
    },
    set(value: number) {
      this.__mockCurrentTime = Number(value) || 0;
      this.dispatchEvent(new Event("timeupdate"));
    },
  });

  HTMLMediaElement.prototype.play = function () {
    this.__mockPaused = false;
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  };

  HTMLMediaElement.prototype.pause = function () {
    this.__mockPaused = true;
    this.dispatchEvent(new Event("pause"));
  };

  HTMLMediaElement.prototype.load = function () {};

  class MockAnalyserNode {
    fftSize = 2048;
    frequencyBinCount = 1024;
    smoothingTimeConstant = 0.8;

    connect() {
      return this;
    }

    getByteFrequencyData(array: Uint8Array) {
      array.fill(0);
    }
  }

  class MockBiquadFilterNode {
    type = "";
    frequency = { value: 0 };
    gain = { value: 0 };

    connect() {
      return this;
    }
  }

  class MockMediaElementSourceNode {
    connect() {
      return this;
    }
  }

  class MockAudioContext {
    state = "running";
    destination = {};

    createMediaElementSource() {
      return new MockMediaElementSourceNode();
    }

    createAnalyser() {
      return new MockAnalyserNode();
    }

    createBiquadFilter() {
      return new MockBiquadFilterNode();
    }

    resume() {
      this.state = "running";
      return Promise.resolve();
    }
  }

  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    value: MockAudioContext,
  });
  Object.defineProperty(window, "webkitAudioContext", {
    configurable: true,
    value: MockAudioContext,
  });

  window.open = function (url?: string | URL) {
    window.__openedMusicUrls?.push(String(url ?? ""));
    return null;
  };

  Object.defineProperty(window, "isSecureContext", {
    configurable: true,
    value: true,
  });

  try {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          window.__copiedMusicLink = String(text);
        },
      },
    });
  } catch {
    window.__copiedMusicLink = "";
  }
};

export const stub_music_environment = async (page: Page): Promise<void> => {
  await page.addInitScript(MUSIC_MEDIA_STUB);
};

export const open_music_page = async (page: Page, path = MUSIC_CONFIG.path): Promise<void> => {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".music-item").first()).toBeVisible();
  await expect(page.locator("#music-header")).toContainText("My Tracks");
};

export const wait_for_music_list = (page: Page, predicate?: (url: URL) => boolean) => {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    if (url.pathname !== "/api/music-list") {
      return false;
    }
    return predicate ? predicate(url) : true;
  });
};

export const wait_for_music_counts = (page: Page) => {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === "/api/music-like/counts" &&
      url.searchParams.has("music_id") &&
      response.request().method() === "GET"
    );
  });
};

export const wait_for_music_vote = (page: Page) => {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/music-like/vote" && response.request().method() === "POST";
  });
};

export const select_track = async (page: Page, index = 0) => {
  const item = page.locator(".music-item").nth(index);
  await item.click();
  await expect(item).toHaveClass(/active/);
  return item;
};

export const active_track_id = (page: Page) => {
  return page.evaluate(() => {
    const button = document.querySelector(".music-item.active .like-btn");
    return (button as HTMLElement | null)?.dataset.musicId ?? null;
  });
};

export const track_title = async (page: Page, index = 0): Promise<string> => {
  return (await page.locator(".music-item").nth(index).locator(".title").innerText()).trim();
};

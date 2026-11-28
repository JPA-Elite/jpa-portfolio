import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  record_visit: vi.fn(),
  should_track_visit: vi.fn(),
  current_site: vi.fn(),
  header_store: new Map<string, string>(),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: (key: string) => state.header_store.get(key) ?? null }),
}));

vi.mock("@/Repositories/PortfolioRepository", () => ({
  PortfolioRepository: vi.fn(),
}));

vi.mock("@/Services/PortfolioService", () => ({
  PortfolioService: vi.fn(() => ({ record_visit: state.record_visit })),
}));

vi.mock("@/site/domains", () => ({
  should_track_visit: state.should_track_visit,
  current_site: state.current_site,
}));

import { record_page_visit } from "@/lib/visit-tracking";

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("record_page_visit", () => {
  beforeEach(() => {
    state.record_visit.mockReset();
    state.record_visit.mockResolvedValue({ status: "success" });
    state.should_track_visit.mockReset();
    state.should_track_visit.mockReturnValue(true);
    state.current_site.mockReset();
    state.current_site.mockReturnValue("professional");
    state.header_store = new Map([
      ["host", "example.com"],
      ["x-forwarded-for", "1.1.1.1, 2.2.2.2"],
      ["user-agent", "Mozilla/5.0"],
    ]);
  });

  it("ignores pages outside the tracked set", async () => {
    record_page_visit("/api/chat");
    await flush();

    expect(state.record_visit).not.toHaveBeenCalled();
  });

  it("records a tracked page with the forwarded address", async () => {
    record_page_visit("/gallery");
    await flush();

    expect(state.current_site).toHaveBeenCalledWith("example.com");
    expect(state.record_visit).toHaveBeenCalledWith({
      page: "/gallery2",
      user_ip: "1.1.1.1",
      user_agent_string: "Mozilla/5.0",
      site: "professional",
    });
  });

  it("falls back to the real ip header", async () => {
    state.header_store.delete("x-forwarded-for");
    state.header_store.set("x-real-ip", "3.3.3.3");

    record_page_visit("/music");
    await flush();

    expect(state.record_visit.mock.calls[0][0].user_ip).toBe("3.3.3.3");
  });

  it("skips hosts that should not be tracked", async () => {
    state.should_track_visit.mockReturnValue(false);

    record_page_visit("/portfolio");
    await flush();

    expect(state.record_visit).not.toHaveBeenCalled();
  });

  it("swallows recording failures", async () => {
    state.record_visit.mockRejectedValue(new Error("db down"));

    record_page_visit("/portfolio");
    await flush();

    expect(state.record_visit).toHaveBeenCalled();
  });
});

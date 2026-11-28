import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PortfolioService } from "@/Services/PortfolioService";
import { SYSTEM_INFO_ADD_MSG, VISIT_ALREADY_RECORDED_MSG } from "@/constants/messages";

function repository() {
  return {
    find_visit_for_day: vi.fn(),
    insert_system_info: vi.fn(),
  };
}

describe("PortfolioService", () => {
  let repo: ReturnType<typeof repository>;
  let service: PortfolioService;

  beforeEach(() => {
    repo = repository();
    service = new PortfolioService(repo as any);
    repo.find_visit_for_day.mockResolvedValue(null);
    repo.insert_system_info.mockResolvedValue({ insertedId: "visit-1" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("takes the first forwarded address", () => {
    expect(service.get_client_ip("1.1.1.1, 2.2.2.2", "3.3.3.3")).toBe("1.1.1.1");
    expect(service.get_client_ip("", "3.3.3.3")).toBe("3.3.3.3");
    expect(service.get_client_ip(null, null)).toBe("");
  });

  it("resolves the location from ipinfo", async () => {
    const fetch_mock = vi.fn(async () =>
      new Response(
        JSON.stringify({ city: "Manila", region: "Metro Manila", country: "PH", loc: "14.6,121.0" }),
      ),
    );
    vi.stubGlobal("fetch", fetch_mock);

    const location = await service.get_ip_location("1.1.1.1");

    expect(fetch_mock).toHaveBeenCalledWith(
      "https://ipinfo.io/1.1.1.1/json",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(location).toEqual({
      ip: "1.1.1.1",
      city: "Manila",
      region: "Metro Manila",
      country: "PH",
      location: "14.6,121.0",
    });
  });

  it("falls back to unknown fields on lookup errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));

    expect(await service.get_ip_location("1.1.1.1")).toEqual({
      ip: "1.1.1.1",
      city: "Unknown",
      region: "Unknown",
      country: "Unknown",
      location: "Unknown",
    });
  });

  it("skips a visit already recorded for the day", async () => {
    repo.find_visit_for_day.mockResolvedValue({ _id: "visit-1" });

    const result = await service.record_visit({ page: "/portfolio", user_ip: "1.1.1.1" });

    expect(result).toEqual({ message: VISIT_ALREADY_RECORDED_MSG, status: "skipped" });
    expect(repo.insert_system_info).not.toHaveBeenCalled();
  });

  it("stores the system info with the resolved site", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ city: "Manila", country: "PH" }))),
    );

    const result = await service.record_visit({
      page: "/music",
      user_ip: "1.1.1.1",
      user_agent_string: "Mozilla/5.0 (Windows NT 10.0)",
      site: "unknown",
    });

    expect(result).toEqual({ message: SYSTEM_INFO_ADD_MSG, status: "success", id: "visit-1" });
    expect(repo.find_visit_for_day).toHaveBeenCalledWith("1.1.1.1", "/music", expect.any(String));
    const stored = repo.insert_system_info.mock.calls[0][0];
    expect(stored).toMatchObject({
      page: "/music",
      site: "social",
      ip_address: "1.1.1.1",
      city: "Manila",
      country: "PH",
    });
    expect(stored.visit_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("keeps an explicit known site", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({}))));

    await service.record_visit({ page: "/music", user_ip: "1.1.1.1", site: "admin" });

    expect(repo.insert_system_info.mock.calls[0][0].site).toBe("admin");
  });

  it("returns an error payload when storing fails", async () => {
    repo.find_visit_for_day.mockRejectedValue(new Error("db down"));

    expect(await service.record_visit({ page: "/portfolio" })).toEqual({
      message: "Error: db down",
      status: "error",
    });
  });
});

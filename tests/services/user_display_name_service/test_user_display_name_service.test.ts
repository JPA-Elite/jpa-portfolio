import { beforeEach, describe, expect, it, vi } from "vitest";

import { UserDisplayNameService } from "@/Services/UserDisplayNameService";

function repository() {
  return {
    find_by_ip: vi.fn(),
    find_display_names_by_ips: vi.fn(),
    find_profiles_by_ips: vi.fn(),
    upsert_display_name: vi.fn(),
    upsert_avatar: vi.fn(),
  };
}

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

describe("UserDisplayNameService", () => {
  let repo: ReturnType<typeof repository>;
  let service: UserDisplayNameService;

  beforeEach(() => {
    repo = repository();
    service = new UserDisplayNameService(repo as any);
    repo.upsert_display_name.mockResolvedValue(undefined);
    repo.upsert_avatar.mockResolvedValue(undefined);
  });

  it("returns the full allowance for a new visitor", async () => {
    repo.find_by_ip.mockResolvedValue(null);

    expect(await service.get_display_name("1.1.1.1")).toEqual([null, 20]);
  });

  it("returns the name and remaining changes for today", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 5,
      changed_date: today(),
    });

    expect(await service.get_display_name("1.1.1.1")).toEqual(["Jane", 15]);
  });

  it("resets the allowance on a new day", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 5,
      changed_date: "2000-01-01",
    });

    expect(await service.get_display_name("1.1.1.1")).toEqual(["Jane", 20]);
  });

  it("returns the full profile", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      avatar_url: "https://avatar/one.webp",
      change_count: 2,
      changed_date: today(),
    });

    expect(await service.get_profile("1.1.1.1")).toEqual(["Jane", "https://avatar/one.webp", 18]);
  });

  it("maps profiles for a list and filters empty ips", async () => {
    repo.find_profiles_by_ips.mockResolvedValue({ "1.1.1.1": { display_name: "Jane" } });

    expect(await service.get_profiles_map(["1.1.1.1", " ", ""])).toEqual({
      "1.1.1.1": { display_name: "Jane" },
    });
    expect(repo.find_profiles_by_ips).toHaveBeenCalledWith(["1.1.1.1"]);
  });

  it("returns an empty map for no ips", async () => {
    expect(await service.get_display_names_map([])).toEqual({});
    expect(repo.find_display_names_by_ips).not.toHaveBeenCalled();
  });

  it("normalizes forwarded ip lists", async () => {
    repo.find_by_ip.mockResolvedValue(null);

    await service.get_display_name("1.1.1.1, 2.2.2.2");

    expect(repo.find_by_ip).toHaveBeenCalledWith("1.1.1.1");
  });

  it("creates the first name with a reset counter", async () => {
    repo.find_by_ip.mockResolvedValue(null);

    expect(await service.save_display_name("1.1.1.1", "  Jane  ")).toEqual(["Jane", 19]);
    expect(repo.upsert_display_name).toHaveBeenCalledWith("1.1.1.1", "Jane", 1, today());
  });

  it("skips the write when the name is unchanged", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 3,
      changed_date: today(),
    });

    expect(await service.save_display_name("1.1.1.1", "Jane")).toEqual(["Jane", 17]);
    expect(repo.upsert_display_name).not.toHaveBeenCalled();
  });

  it("resets the counter on a new day", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 19,
      changed_date: "2000-01-01",
    });

    expect(await service.save_display_name("1.1.1.1", "Janet")).toEqual(["Janet", 19]);
    expect(repo.upsert_display_name).toHaveBeenCalledWith("1.1.1.1", "Janet", 1, today());
  });

  it("blocks changes at the daily limit", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 20,
      changed_date: today(),
    });

    expect(await service.save_display_name("1.1.1.1", "Janet")).toEqual([null, 0]);
    expect(repo.upsert_display_name).not.toHaveBeenCalled();
  });

  it("counts a normal change", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      display_name: "Jane",
      change_count: 4,
      changed_date: today(),
    });

    expect(await service.save_display_name("1.1.1.1", "Janet")).toEqual(["Janet", 15]);
    expect(repo.upsert_display_name).toHaveBeenCalledWith("1.1.1.1", "Janet", 5, today());
  });

  it("gets the avatar status for new and existing visitors", async () => {
    repo.find_by_ip.mockResolvedValueOnce(null).mockResolvedValueOnce({
      ip_address: "1.1.1.1",
      avatar_url: "https://avatar/one.webp",
      avatar_change_count: 3,
      avatar_changed_date: today(),
    });

    expect(await service.get_avatar_status("1.1.1.1")).toEqual([null, 20]);
    expect(await service.get_avatar_status("1.1.1.1")).toEqual([
      "https://avatar/one.webp",
      17,
    ]);
  });

  it("stores the first avatar", async () => {
    repo.find_by_ip.mockResolvedValue(null);

    expect(await service.save_avatar("1.1.1.1", "https://avatar/one.webp")).toEqual([
      "https://avatar/one.webp",
      null,
    ]);
    expect(repo.upsert_avatar).toHaveBeenCalledWith(
      "1.1.1.1",
      "https://avatar/one.webp",
      1,
      today(),
    );
  });

  it("short-circuits an identical avatar", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      avatar_url: "https://avatar/one.webp",
      avatar_change_count: 1,
      avatar_changed_date: today(),
    });

    expect(await service.save_avatar("1.1.1.1", "https://avatar/one.webp")).toEqual([
      "https://avatar/one.webp",
      "https://avatar/one.webp",
    ]);
    expect(repo.upsert_avatar).not.toHaveBeenCalled();
  });

  it("blocks avatar changes at the daily limit", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      avatar_url: "https://avatar/one.webp",
      avatar_change_count: 20,
      avatar_changed_date: today(),
    });

    expect(await service.save_avatar("1.1.1.1", null)).toEqual([null, "https://avatar/one.webp"]);
  });

  it("replaces the avatar and reports the previous url", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      avatar_url: "https://avatar/one.webp",
      avatar_change_count: 2,
      avatar_changed_date: today(),
    });

    expect(await service.save_avatar("1.1.1.1", "https://avatar/two.webp")).toEqual([
      "https://avatar/two.webp",
      "https://avatar/one.webp",
    ]);
    expect(repo.upsert_avatar).toHaveBeenCalledWith(
      "1.1.1.1",
      "https://avatar/two.webp",
      3,
      today(),
    );
  });

  it("resets the avatar counter on a new day", async () => {
    repo.find_by_ip.mockResolvedValue({
      ip_address: "1.1.1.1",
      avatar_url: "https://avatar/one.webp",
      avatar_change_count: 20,
      avatar_changed_date: "2000-01-01",
    });

    expect(await service.save_avatar("1.1.1.1", "https://avatar/two.webp")).toEqual([
      "https://avatar/two.webp",
      "https://avatar/one.webp",
    ]);
    expect(repo.upsert_avatar).toHaveBeenCalledWith(
      "1.1.1.1",
      "https://avatar/two.webp",
      1,
      today(),
    );
  });
});

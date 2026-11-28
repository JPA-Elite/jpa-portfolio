import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { PortfolioRepository } from "@/Repositories/PortfolioRepository";
import { fake_collection } from "../shared/fake_collection";

describe("PortfolioRepository", () => {
  let repo: PortfolioRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new PortfolioRepository();
  });

  it("inserts portfolio and system info documents", async () => {
    state.collection.insertOne.mockResolvedValueOnce({ insertedId: "p1" });
    state.collection.insertOne.mockResolvedValueOnce({ insertedId: "v1" });

    expect(await repo.insert_portfolio({ page: "/portfolio" })).toEqual({ insertedId: "p1" });
    expect(await repo.insert_system_info({ page: "/portfolio" })).toEqual({ insertedId: "v1" });
    expect(state.collection.insertOne).toHaveBeenNthCalledWith(1, { page: "/portfolio" });
  });

  it("finds a visit for the day", async () => {
    state.collection.findOne.mockResolvedValue({ _id: "v1" });

    const visit = await repo.find_visit_for_day("1.1.1.1", "/portfolio", "2026-01-01");

    expect(visit).toEqual({ _id: "v1" });
    expect(state.collection.findOne).toHaveBeenCalledWith(
      { ip_address: "1.1.1.1", page: "/portfolio", visit_date: "2026-01-01" },
      { projection: undefined },
    );
  });
});

import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IPortfolioRepository } from "@/Repositories/Interfaces/IPortfolioRepository";
import { MongoCollections } from "@/constants/db_collections";

export class PortfolioRepository extends BaseRepository implements IPortfolioRepository {
  constructor() {
    super(MongoCollections.VISITORS);
  }

  async insert_portfolio(portfolio_data: MongoDocument): Promise<{ insertedId: unknown }> {
    return this.insert_one(portfolio_data);
  }

  async insert_system_info(system_info: MongoDocument): Promise<{ insertedId: unknown }> {
    return this.insert_one(system_info);
  }

  async find_visit_for_day(
    ip_address: string,
    page: string,
    visit_date: unknown,
  ): Promise<MongoDocument | null> {
    return this.find_one({
      ip_address,
      page,
      visit_date,
    } as MongoDocument);
  }
}

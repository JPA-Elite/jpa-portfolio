import type { MongoDocument } from "@/Repositories/BaseRepository";

export interface IPortfolioRepository {
  insert_portfolio(portfolio_data: MongoDocument): Promise<{ insertedId: unknown }>;
  insert_system_info(system_info: MongoDocument): Promise<{ insertedId: unknown }>;
  find_visit_for_day(
    ip_address: string,
    page: string,
    visit_date: unknown,
  ): Promise<MongoDocument | null>;
}

import { headers } from "next/headers";
import { PortfolioRepository } from "@/Repositories/PortfolioRepository";
import { PortfolioService } from "@/Services/PortfolioService";
import { current_site, should_track_visit } from "@/site/domains";

const TRACKED_PAGES = new Set([
  "/portfolio",
  "/gallery",
  "/vlog",
  "/music",
  "/concern",
  "/donation",
  "/build",
  "/add_portfolio_form",
  "/admin/login",
]);

const visit_tracker = new PortfolioService(new PortfolioRepository());

export function record_page_visit(page: string): void {
  if (!TRACKED_PAGES.has(page)) {
    return;
  }

  void (async () => {
    try {
      const store = await headers();
      const host = store.get("host") ?? "";
      if (!should_track_visit(host)) {
        return;
      }
      const forwarded = store.get("x-forwarded-for") ?? "";
      const remote = store.get("x-real-ip") ?? "";
      const user_ip = forwarded ? forwarded.split(",")[0].trim() : remote;
      const user_agent_string = store.get("user-agent") ?? "";
      await visit_tracker.record_visit({
        page,
        user_ip,
        user_agent_string,
        site: current_site(host),
      });
    } catch {
      return;
    }
  })();
}

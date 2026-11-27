import os from "node:os";
import type { IPortfolioRepository } from "@/Repositories/Interfaces/IPortfolioRepository";
import { SystemInfo } from "@/Models/SystemInfo";
import { SYSTEM_INFO_ADD_MSG, VISIT_ALREADY_RECORDED_MSG } from "@/constants/messages";
import { SITE_ADMIN, SITE_PROFESSIONAL, SITE_SOCIAL, page_site } from "@/site/constants";
import { philippinesNow } from "@/utils/datetime";
import { deviceFamily, osFamily } from "@/utils/userAgent";

export type IpLocation = {
  ip: string;
  city: string;
  region: string;
  country: string;
  location: string;
};

export class PortfolioService {
  readonly repository: IPortfolioRepository;

  constructor(repository: IPortfolioRepository) {
    this.repository = repository;
  }

  get_client_ip(forwardedFor: string | null | undefined, remoteAddr: string | null | undefined): string {
    const ip = forwardedFor || remoteAddr || "";
    return ip.split(",")[0];
  }

  async get_ip_location(ip: string): Promise<IpLocation> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const response = await fetch(`https://ipinfo.io/${ip}/json`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = (await response.json()) as Record<string, any>;

      return {
        ip,
        city: data.city ?? "Unknown",
        region: data.region ?? "Unknown",
        country: data.country ?? "Unknown",
        location: data.loc ?? "Unknown",
      };
    } catch {
      return { ip, city: "Unknown", region: "Unknown", country: "Unknown", location: "Unknown" };
    }
  }

  async record_visit(params: {
    page: string;
    user_ip?: string | null;
    user_agent_string?: string | null;
    site?: string | null;
  }): Promise<Record<string, unknown>> {
    try {
      const user_ip = params.user_ip ?? "";
      const current = philippinesNow();
      const visit_date = current.visit_date;

      const existing = await this.repository.find_visit_for_day(user_ip, params.page, visit_date);
      if (existing) {
        return { message: VISIT_ALREADY_RECORDED_MSG, status: "skipped" };
      }

      const user_agent_string = params.user_agent_string ?? "";
      const location_info = await this.get_ip_location(user_ip);

      const architecture = `${process.arch} ${os.arch()}`;
      const site =
        params.site && [SITE_PROFESSIONAL, SITE_SOCIAL, SITE_ADMIN].includes(params.site)
          ? params.site
          : page_site(params.page);

      const system_info = new SystemInfo({
        system: os.type(),
        node: os.hostname(),
        release: os.release(),
        version: os.version?.() ?? "",
        platform: os.platform(),
        architecture,
        user_agent: user_agent_string,
        device: deviceFamily(user_agent_string),
        brand: "",
        model: "Unknown Model",
        browser: "",
        browser_version: "",
        os: osFamily(user_agent_string),
        os_version: "",
        page: params.page,
        site,
        timestamp: current.timestamp,
        occurred_at: current.occurred_at,
        visit_date,
        ip_address: location_info.ip,
        city: location_info.city,
        region: location_info.region,
        country: location_info.country,
        location: location_info.location,
      });

      const result = await this.repository.insert_system_info(system_info.to_dict());
      return {
        message: SYSTEM_INFO_ADD_MSG,
        status: "success",
        id: String(result.insertedId),
      };
    } catch (error) {
      return { message: String(error), status: "error" };
    }
  }
}

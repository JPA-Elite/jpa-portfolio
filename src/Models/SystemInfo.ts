import { stringId } from "@/utils/mongo";

export class SystemInfo {
  _id: string | null;
  visit_date: unknown;
  system: unknown;
  node: unknown;
  release: unknown;
  version: unknown;
  platform: unknown;
  architecture: unknown;
  user_agent: unknown;
  device: unknown;
  brand: unknown;
  model: unknown;
  browser: unknown;
  browser_version: unknown;
  os: unknown;
  os_version: unknown;
  page: unknown;
  site: unknown;
  timestamp: unknown;
  occurred_at: unknown;
  image_capture: unknown;
  ip_address: unknown;
  city: unknown;
  region: unknown;
  country: unknown;
  location: unknown;

  constructor(params: Record<string, any> = {}) {
    this._id = stringId(params._id);
    this.visit_date = params.visit_date ?? null;
    this.system = params.system ?? null;
    this.node = params.node ?? null;
    this.release = params.release ?? null;
    this.version = params.version ?? null;
    this.platform = params.platform ?? null;
    this.architecture = params.architecture ?? null;
    this.user_agent = params.user_agent ?? null;
    this.device = params.device ?? null;
    this.brand = params.brand ?? null;
    this.model = params.model ?? null;
    this.browser = params.browser ?? null;
    this.browser_version = params.browser_version ?? null;
    this.os = params.os ?? null;
    this.os_version = params.os_version ?? null;
    this.page = params.page ?? null;
    this.site = params.site ?? null;
    this.timestamp = params.timestamp ?? null;
    this.occurred_at = params.occurred_at ?? null;
    this.image_capture = params.image_capture ?? null;
    this.ip_address = params.ip_address ?? null;
    this.city = params.city ?? null;
    this.region = params.region ?? null;
    this.country = params.country ?? null;
    this.location = params.location ?? null;
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      system: this.system,
      node: this.node,
      release: this.release,
      version: this.version,
      platform: this.platform,
      architecture: this.architecture,
      user_agent: this.user_agent,
      device: this.device,
      brand: this.brand,
      model: this.model,
      browser: this.browser,
      browser_version: this.browser_version,
      os: this.os,
      os_version: this.os_version,
      page: this.page,
      site: this.site,
      timestamp: this.timestamp,
      occurred_at: this.occurred_at,
      visit_date: this.visit_date,
      image_capture: this.image_capture,
      ip_address: this.ip_address,
      city: this.city,
      region: this.region,
      country: this.country,
      location: this.location,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): SystemInfo {
    const source = data ?? {};
    return new SystemInfo({
      system: source.system,
      node: source.node,
      release: source.release,
      version: source.version,
      platform: source.platform,
      architecture: source.architecture,
      user_agent: source.user_agent,
      device: source.device,
      brand: source.brand,
      model: source.model,
      browser: source.browser,
      browser_version: source.browser_version,
      os: source.os,
      os_version: source.os_version,
      page: source.page,
      site: source.site,
      timestamp: source.timestamp,
      occurred_at: source.occurred_at,
      visit_date: source.visit_date,
      ip_address: source.ip_address,
      city: source.city,
      region: source.region,
      country: source.country,
      location: source.location,
      _id: source._id,
      image_capture: source.image_capture,
    });
  }
}

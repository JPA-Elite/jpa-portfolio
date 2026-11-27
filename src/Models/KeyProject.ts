import { numericId, stringId } from "@/utils/mongo";

export class KeyProject {
  _id: string | null;
  id: unknown;
  title: Record<string, string>;
  description: Record<string, string>;
  stack: string;
  status: string;
  image_url: unknown;
  demo_url: string;
  repo_url: string;
  sort_order: number;
  is_active: boolean;
  slides: unknown[];

  constructor(params: {
    id?: unknown;
    title?: Record<string, string>;
    description?: Record<string, string>;
    stack?: string;
    status?: string;
    image_url?: unknown;
    demo_url?: string;
    repo_url?: string;
    sort_order?: number;
    is_active?: boolean;
    slides?: unknown[];
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = numericId(params.id);
    this.title = params.title || {};
    this.description = params.description || {};
    this.stack = params.stack || "";
    this.status = params.status || "shipped";
    this.image_url = params.image_url ?? null;
    this.demo_url = params.demo_url || "";
    this.repo_url = params.repo_url || "";
    this.sort_order = Number(params.sort_order || 0);
    this.is_active = Boolean(params.is_active ?? true);
    this.slides = params.slides || [];
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      title: this.title,
      description: this.description,
      stack: this.stack,
      status: this.status,
      image_url: this.image_url,
      demo_url: this.demo_url,
      repo_url: this.repo_url,
      sort_order: this.sort_order,
      is_active: this.is_active,
      slides: this.slides,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): KeyProject {
    const source = data ?? {};
    return new KeyProject({
      _id: source._id,
      id: source.id,
      title: source.title ?? {},
      description: source.description ?? {},
      stack: source.stack ?? "",
      status: source.status ?? "shipped",
      image_url: source.image_url ?? null,
      demo_url: source.demo_url ?? "",
      repo_url: source.repo_url ?? "",
      sort_order: source.sort_order ?? 0,
      is_active: source.is_active ?? true,
      slides: source.slides ?? [],
    });
  }
}

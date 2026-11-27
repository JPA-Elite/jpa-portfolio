import { numericId, stringId } from "@/utils/mongo";

export class Gallery {
  _id: string | null;
  id: unknown;
  title: Record<string, string>;
  description: Record<string, string>;
  image_url: unknown;
  tags: string[];

  constructor(params: {
    id?: unknown;
    title?: Record<string, string>;
    description?: Record<string, string>;
    image_url?: unknown;
    tags?: string[];
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = numericId(params.id);
    this.title = params.title || {};
    this.description = params.description || {};
    this.image_url = params.image_url ?? null;
    this.tags = params.tags || [];
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      title: this.title,
      description: this.description,
      image_url: this.image_url,
      tags: this.tags,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): Gallery {
    const source = data ?? {};
    return new Gallery({
      _id: source._id,
      id: source.id,
      title: source.title ?? {},
      description: source.description ?? {},
      image_url: source.image_url ?? null,
      tags: source.tags ?? [],
    });
  }
}

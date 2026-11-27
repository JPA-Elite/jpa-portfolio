import { numericId, stringId } from "@/utils/mongo";

export class Video {
  _id: string | null;
  id: unknown;
  title: Record<string, string>;
  description: Record<string, string>;
  file: unknown;
  video_url: unknown;
  tags: string[];

  constructor(params: {
    id?: unknown;
    title?: Record<string, string>;
    description?: Record<string, string>;
    file?: unknown;
    video_url?: unknown;
    tags?: string[];
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = numericId(params.id);
    this.title = params.title || {};
    this.description = params.description || {};
    this.file = params.file ?? null;
    this.video_url = params.video_url ?? null;
    this.tags = params.tags || [];
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      title: this.title,
      description: this.description,
      file: this.file,
      video_url: this.video_url,
      tags: this.tags,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): Video {
    const source = data ?? {};
    return new Video({
      _id: source._id,
      id: source.id,
      title: source.title ?? {},
      description: source.description ?? {},
      file: source.file ?? null,
      video_url: source.video_url ?? null,
      tags: source.tags ?? [],
    });
  }
}

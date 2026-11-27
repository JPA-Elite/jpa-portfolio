import { stringId } from "@/utils/mongo";

export class Music {
  static readonly CATEGORIES = [
    "All",
    "Rap",
    "Love Song",
    "Pop",
    "R&B",
    "Rock",
    "Chill",
    "Party",
    "Workout",
    "Mood",
    "Focus",
  ];

  _id: string | null;
  id: unknown;
  title: unknown;
  artist: unknown;
  url: unknown;
  image: unknown;
  duration: unknown;
  lyrics: string;
  category: string;

  constructor(params: {
    id?: unknown;
    title?: unknown;
    artist?: unknown;
    url?: unknown;
    image?: unknown;
    duration?: unknown;
    lyrics?: string;
    category?: string;
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = params.id ?? null;
    this.title = params.title ?? null;
    this.artist = params.artist ?? null;
    this.url = params.url ?? null;
    this.image = params.image ?? null;
    this.duration = params.duration ?? null;
    this.lyrics = params.lyrics || "";
    this.category = params.category || "All";
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      title: this.title,
      artist: this.artist,
      url: this.url,
      image: this.image,
      duration: this.duration,
      lyrics: this.lyrics,
      category: this.category,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): Music {
    const source = data ?? {};
    return new Music({
      _id: source._id,
      id: source.id,
      title: source.title,
      artist: source.artist,
      url: source.url,
      image: source.image,
      duration: source.duration,
      lyrics: source.lyrics ?? "",
      category: source.category ?? "All",
    });
  }
}

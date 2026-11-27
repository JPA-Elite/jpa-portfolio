import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { IMusicRepository } from "@/Repositories/Interfaces/IMusicRepository";
import { Music } from "@/Models/Music";
import { SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import type { MongoDocument } from "@/Repositories/BaseRepository";

const execFileAsync = promisify(execFile);

export class MusicService {
  readonly repository: IMusicRepository;

  constructor(repository: IMusicRepository) {
    this.repository = repository;
  }

  async get_duration(temp_path: string): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration",
          "-of",
          "default=noprint_wrappers=1:nokey=1",
          temp_path,
        ],
        { timeout: 30000 },
      );
      const total_seconds = Math.round(Number.parseFloat(stdout.trim()) * 100) / 100;
      if (!Number.isFinite(total_seconds)) {
        return null;
      }
      const minutes = Math.floor(total_seconds / 60);
      const seconds = Math.floor(total_seconds % 60);
      return `${minutes}:${String(seconds).padStart(2, "0")}`;
    } catch {
      return null;
    }
  }

  async _extract_spotify_track_info(
    spotify_url: string,
  ): Promise<[string | null, string | null]> {
    const track_id_match = spotify_url.match(/track\/([a-zA-Z0-9]+)/);
    if (!track_id_match) {
      return [null, null];
    }

    const track_id = track_id_match[1];
    const oembed_url = `https://open.spotify.com/oembed?url=spotify:track:${track_id}&format=json`;

    try {
      const response = await fetch(oembed_url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(30000),
      });
      const data = (await response.json()) as Record<string, any>;
      const title = String(data.title ?? "");
      if (title.includes(" - ")) {
        const parts = title.split(" - ");
        const artist = parts.pop() as string;
        return [parts.join(" - ").trim(), artist.trim()];
      }
      return [title, ""];
    } catch {
      return [null, null];
    }
  }

  async _search_youtube_for_spotify_track(
    track_name: string,
    artist: string,
  ): Promise<string> {
    const queries = artist
      ? [
          `${track_name} ${artist} audio`,
          `${track_name} ${artist}`,
          `${track_name} audio`,
        ]
      : [`${track_name} audio`, `${track_name} lyrics`, `${track_name} karaoke`, track_name];

    for (const search_query of queries) {
      try {
        const { stdout } = await execFileAsync(
          "yt-dlp",
          ["--quiet", "--skip-download", "--no-warnings", "-g", `ytsearch1:${search_query}`],
          { timeout: 60000 },
        );
        const first = stdout
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)[0];
        if (first) {
          return first;
        }
      } catch {
        continue;
      }
    }

    throw new Error(`Could not find YouTube match for '${track_name}' by '${artist}'`);
  }

  async _download_audio_from_url(url: string): Promise<string> {
    const out_path = path.join(os.tmpdir(), `${crypto.randomUUID()}.mp3`);
    let resolved_url = url;

    if (url.includes("spotify.com/track/")) {
      const [track_name, artist] = await this._extract_spotify_track_info(url);
      if (!track_name) {
        throw new Error(
          "Cannot extract track info from Spotify URL. " +
            "Please provide a YouTube or direct audio URL instead.",
        );
      }
      resolved_url = await this._search_youtube_for_spotify_track(track_name, artist ?? "");
    }

    const temp_base = path.join(os.tmpdir(), crypto.randomUUID());

    try {
      await execFileAsync(
        "yt-dlp",
        [
          "-f",
          "bestaudio/best",
          "-x",
          "--audio-format",
          "mp3",
          "--audio-quality",
          "0",
          "-o",
          `${temp_base}.%(ext)s`,
          "--no-check-certificate",
          resolved_url,
        ],
        { timeout: 300000 },
      );

      const produced = fs
        .readdirSync(os.tmpdir())
        .filter((name) => name.startsWith(path.basename(temp_base)))
        .map((name) => path.join(os.tmpdir(), name));

      if (!produced.length) {
        throw new Error("yt-dlp did not produce an output file");
      }

      const audio_file = produced[0];
      await execFileAsync(
        "ffmpeg",
        ["-y", "-i", audio_file, "-vn", "-acodec", "libmp3lame", "-q:a", "0", out_path],
        { timeout: 300000 },
      );

      for (const file of produced) {
        if (fs.existsSync(file)) {
          fs.unlinkSync(file);
        }
      }

      if (!fs.existsSync(out_path) || fs.statSync(out_path).size === 0) {
        throw new Error("ffmpeg conversion failed");
      }
      return out_path;
    } catch (error) {
      if (fs.existsSync(out_path)) {
        fs.unlinkSync(out_path);
      }
      throw error;
    }
  }

  async get_music_by_id(music_id: string): Promise<MongoDocument | null> {
    return this.repository.get_music_by_id(music_id);
  }

  async get_music_by_url(music_url: string): Promise<MongoDocument | null> {
    return this.repository.get_music_by_url(music_url);
  }

  async get_paginated_music_list(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
    search_query = "",
    category = "",
  ): Promise<[Music[], number]> {
    const [data, total_data] = await this.repository.get_paginated_music_list(
      page,
      per_page,
      order,
      search_query,
      category,
    );
    return [data.map((music) => Music.from_dict(music)), total_data];
  }

  async get_all_categories(): Promise<unknown[]> {
    return this.repository.get_all_categories();
  }

  async get_category_counts(): Promise<Record<string, number>> {
    return this.repository.get_category_counts();
  }

  async _resolve_music_file(
    data: MongoDocument & { music_file?: File | null; music_url_input?: string | null },
  ): Promise<string | null> {
    const music_file = data.music_file ?? null;
    const music_url_input = data.music_url_input ?? null;
    const source_type = (data.music_source_type as string) ?? "file";

    delete data.music_file;
    delete data.music_url_input;
    delete data.music_source_type;

    if (source_type === "url" && music_url_input) {
      return this._download_audio_from_url(music_url_input.trim());
    }

    if (music_file) {
      const temp_path = path.join(os.tmpdir(), crypto.randomUUID());
      fs.writeFileSync(temp_path, Buffer.from(await music_file.arrayBuffer()));
      return temp_path;
    }

    return null;
  }

  async add_music(
    data: MongoDocument & { music_file?: File | null; image_file?: File | null },
  ): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }
    data.lyrics = typeof data.lyrics === "string" ? data.lyrics : "";
    data.category = data.category ?? "All";

    let music_url: string | null = null;
    let image_url: string | null = null;
    let duration: string | null = null;
    let temp_music_path: string | null = null;

    try {
      temp_music_path = await this._resolve_music_file(data);
      if (temp_music_path) {
        const audioBuffer = fs.readFileSync(temp_music_path);
        music_url = await upload_file_to_cloudinary(audioBuffer, {
          resource_type: CloudinaryResourceType.AUDIO,
          folder: CloudinaryFolders.MUSIC,
        });
        duration = await this.get_duration(temp_music_path);
        fs.unlinkSync(temp_music_path);
        temp_music_path = null;
      }

      const image_file = data.image_file ?? null;
      delete data.image_file;

      if (image_file) {
        const buffer = Buffer.from(await image_file.arrayBuffer());
        image_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.IMAGE,
          folder: CloudinaryFolders.MUSIC,
          filename: image_file.name,
        });
      }

      data.url = music_url;
      data.image = image_url;
      data.duration = duration;

      const music = new Music(data as Record<string, any>);
      return this.repository.add_music(music);
    } catch (error) {
      await cleanup_uploaded_files(music_url, image_url);
      throw error;
    } finally {
      if (temp_music_path && fs.existsSync(temp_music_path)) {
        fs.unlinkSync(temp_music_path);
      }
    }
  }

  async update_music(
    music_id: string,
    data: MongoDocument & { music_file?: File | null; image_file?: File | null },
  ): Promise<boolean> {
    const existing_music = await this.get_music_by_id(music_id);
    if (!existing_music) {
      return false;
    }

    const update_data: MongoDocument = {
      title: data.title || existing_music.title,
      artist: data.artist || existing_music.artist,
      lyrics: data.lyrics !== undefined && data.lyrics !== null ? data.lyrics : existing_music.lyrics ?? "",
      category: data.category || existing_music.category || "All",
    };

    let new_music_url: string | null = null;
    let new_image_url: string | null = null;
    let duration: string | null = existing_music.duration ?? null;
    let temp_music_path: string | null = null;

    try {
      temp_music_path = await this._resolve_music_file(data);
      if (temp_music_path) {
        if (existing_music.url) {
          await cleanup_uploaded_files(existing_music.url, null);
        }

        const audioBuffer = fs.readFileSync(temp_music_path);
        new_music_url = await upload_file_to_cloudinary(audioBuffer, {
          resource_type: CloudinaryResourceType.AUDIO,
          folder: CloudinaryFolders.MUSIC,
        });

        duration = await this.get_duration(temp_music_path);
        fs.unlinkSync(temp_music_path);
        temp_music_path = null;

        update_data.url = new_music_url;
      } else {
        update_data.url = existing_music.url;
      }

      const image_file = data.image_file ?? null;
      delete data.image_file;

      if (image_file) {
        if (existing_music.image) {
          await cleanup_uploaded_files(null, existing_music.image);
        }

        const buffer = Buffer.from(await image_file.arrayBuffer());
        new_image_url = await upload_file_to_cloudinary(buffer, {
          resource_type: CloudinaryResourceType.IMAGE,
          folder: CloudinaryFolders.MUSIC,
          filename: image_file.name,
        });

        update_data.image = new_image_url;
      } else {
        update_data.image = existing_music.image;
      }

      update_data.id = existing_music.id || crypto.randomUUID();
      update_data.duration = duration;

      const music = new Music(update_data);
      return this.repository.update_music(music_id, music);
    } catch (error) {
      await cleanup_uploaded_files(new_music_url, new_image_url);
      throw error;
    } finally {
      if (temp_music_path && fs.existsSync(temp_music_path)) {
        fs.unlinkSync(temp_music_path);
      }
    }
  }

  async delete_music(music_id: string): Promise<boolean> {
    const existing_music = await this.get_music_by_id(music_id);
    if (!existing_music) {
      return false;
    }

    await cleanup_uploaded_files(existing_music.url, existing_music.image);
    return this.repository.delete_music(music_id);
  }

  async get_total_music_count(): Promise<number> {
    return this.repository.get_total_music_count();
  }
}

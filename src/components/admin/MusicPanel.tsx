"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";

interface MusicItem {
  _id: string;
  title?: string;
  artist?: string;
  url?: string;
  image?: string;
  lyrics?: string;
  category?: string;
}

interface MusicListResponse {
  music?: MusicItem[];
  total_pages?: number;
}

interface ActionResponse {
  message?: string;
}

interface LyricsLine {
  time: number | null;
  text: string;
}

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
    openAdminImagePreview?: (url: string, title?: string) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20, 50];
const CATEGORIES = [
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
const DROP_PROMPT = "Drag & Drop image here, or click to select";
const LRC_TIME_RE = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

function format_lrc_time(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);
  return `[${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(centis).padStart(2, "0")}]`;
}

function parse_lrc(raw: string): LyricsLine[] | null {
  if (!raw || !raw.trim() || !/\[\d{1,2}:\d{1,2}/.test(raw)) return null;
  const lines: LyricsLine[] = [];
  for (const row of raw.split(/\r\n|\r|\n/)) {
    const times: number[] = [];
    let match: RegExpExecArray | null;
    LRC_TIME_RE.lastIndex = 0;
    while ((match = LRC_TIME_RE.exec(row)) !== null) {
      const fractionRaw = match[3] ? match[3].padEnd(3, "0") : "0";
      times.push(Number(match[1]) * 60 + Number(match[2]) + Number(fractionRaw) / 1000);
    }
    const text = row.replace(LRC_TIME_RE, "").trim();
    if (!times.length) continue;
    times.forEach((time) => lines.push({ time, text }));
  }
  lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  return lines;
}

function build_editor_lines(raw: string): LyricsLine[] {
  const parsed = parse_lrc(raw);
  if (parsed) return parsed;
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((text) => ({ time: null, text }));
}

function lines_to_lrc(lines: LyricsLine[]): string {
  return lines
    .map((line) => `${line.time != null ? format_lrc_time(line.time) : ""}${line.text}`)
    .join("\n");
}

async function read_action_response(response: Response): Promise<ActionResponse | null> {
  return (await response.json().catch(() => null)) as ActionResponse | null;
}

function hide_modal(modal: HTMLElement | null): void {
  if (!modal) return;
  window.bootstrap?.Modal.getInstance(modal)?.hide();
}

export function MusicPanel() {
  const [rows, setRows] = useState<MusicItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [order, setOrder] = useState("desc");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [addVersion, setAddVersion] = useState(0);
  const [addFullscreen, setAddFullscreen] = useState(false);

  const addModalRef = useRef<HTMLDivElement>(null);
  const addDialogRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestTokenRef = useRef(0);

  useEffect(() => {
    const token = ++requestTokenRef.current;
    setLoading(true);
    setFailed(false);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
      order,
    });
    if (search.trim()) params.set("search", search.trim());

    fetch(`/admin/api/music-list?${params.toString()}`)
      .then((response) => {
        if (!response.ok) throw new Error("Failed to fetch music");
        return response.json() as Promise<MusicListResponse>;
      })
      .then((data) => {
        if (token !== requestTokenRef.current) return;
        setRows(Array.isArray(data.music) ? data.music : []);
        setTotalPages(Number(data.total_pages) || 1);
        setLoading(false);
      })
      .catch(() => {
        if (token !== requestTokenRef.current) return;
        setRows([]);
        setFailed(true);
        setLoading(false);
      });
  }, [page, perPage, order, search, reloadToken]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(searchRef.current?.value || "");
      setPage(1);
    }, 300);
  }, []);

  const togglePreview = useCallback(
    async (item: MusicItem) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (playingId === item._id) {
        audio.pause();
        audio.currentTime = 0;
        setPlayingId(null);
        return;
      }
      audio.src = item.url || "";
      audio.currentTime = 0;
      try {
        await audio.play();
        setPlayingId(item._id);
      } catch {
        window.notify("Unable to play this track.", "error");
      }
    },
    [playingId]
  );

  const deleteTrack = useCallback((item: MusicItem) => {
    window.confirmDelete(
      `Are you sure you want to delete <strong>${item.title || ""}</strong> by <em>${item.artist || ""}</em>?`,
      async () => {
        const response = await fetch(`/admin/api/delete-music/${item._id}`, { method: "DELETE" });
        const data = await read_action_response(response);
        if (response.ok) {
          window.notify(data?.message || "Music deleted.", "success");
          setReloadToken((value) => value + 1);
        } else {
          window.notify("Failed to delete music.", "error");
        }
      }
    );
  }, []);

  const toggleAddFullscreen = useCallback(() => {
    const dialog = addDialogRef.current;
    if (!dialog) return;
    dialog.classList.toggle("modal-fullscreen");
    const isFull = dialog.classList.contains("modal-fullscreen");
    const body = dialog.querySelector(".modal-body") as HTMLElement | null;
    if (body) body.style.maxHeight = isFull ? "calc(100vh - 120px)" : "";
    setAddFullscreen(isFull);
  }, []);

  return (
    <div className="app-content">
      <div className="container-fluid">
        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 admin-table-toolbar">
                  <div className="d-flex flex-wrap align-items-center gap-2 admin-table-filters">
                    <div className="d-flex align-items-center gap-2 admin-table-show">
                      <label htmlFor="perPageSelect" className="form-label mb-0">
                        Show
                      </label>
                      <select
                        ref={perPageRef}
                        id="perPageSelect"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "auto" }}
                        defaultValue={perPage}
                        onChange={() => {
                          setPerPage(Number(perPageRef.current?.value) || 10);
                          setPage(1);
                        }}
                      >
                        {PER_PAGE_OPTIONS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                      <span>entries</span>
                    </div>
                    <input
                      ref={searchRef}
                      id="searchInput"
                      type="search"
                      className="form-control form-control-sm admin-table-filter-input"
                      style={{ width: "220px" }}
                      placeholder="Search title, artist, or lyrics"
                      onInput={handleSearch}
                    />
                    <select
                      ref={orderRef}
                      id="orderSelect"
                      className="form-select form-select-sm admin-table-filter-select"
                      style={{ width: "150px" }}
                      defaultValue={order}
                      onChange={() => {
                        setOrder(orderRef.current?.value || "desc");
                        setPage(1);
                      }}
                    >
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                  </div>
                  <div className="admin-table-action">
                    <button
                      className="btn btn-success"
                      data-bs-toggle="modal"
                      data-bs-target="#addMusicModal"
                      onMouseDown={() => setAddVersion((value) => value + 1)}
                    >
                      <i className="bi bi-plus-circle" /> Add Music
                    </button>
                  </div>

                  <div ref={addModalRef} className="modal fade" id="addMusicModal" tabIndex={-1} aria-hidden="true">
                    <div ref={addDialogRef} className="modal-dialog">
                      <div className="modal-content">
                        <div className="modal-header">
                          <h5 className="modal-title me-auto">Add New Music</h5>
                          <div className="d-flex align-items-center gap-1">
                            <button
                              type="button"
                              className="btn p-1 preview-header-btn"
                              id="addMusicMaximizeBtn"
                              aria-label="Maximize"
                              title="Maximize"
                              onClick={toggleAddFullscreen}
                            >
                              <i
                                className={
                                  addFullscreen
                                    ? "bi bi-fullscreen-exit"
                                    : "bi bi-arrows-fullscreen"
                                }
                              />
                            </button>
                            <button
                              type="button"
                              className="btn p-1 preview-header-btn"
                              data-bs-dismiss="modal"
                              aria-label="Close"
                            >
                              <i className="bi bi-x-lg" />
                            </button>
                          </div>
                        </div>
                        <div className="modal-body">
                          <AddMusicForm
                            key={`add-${addVersion}`}
                            onSaved={() => {
                              hide_modal(addModalRef.current);
                              setAddVersion((value) => value + 1);
                              setReloadToken((value) => value + 1);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="table-responsive-wrapper">
                  <table className="table table-bordered table-hover">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>Title</th>
                        <th>Artist</th>
                        <th>Category</th>
                        <th>Preview</th>
                        <th>Image</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody id="musicTableBody">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      ) : failed ? (
                        <tr>
                          <td colSpan={7} className="text-center text-danger">
                            Error loading data
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center">
                            No music found
                          </td>
                        </tr>
                      ) : (
                        rows.map((item, index) => (
                          <tr key={item._id}>
                            <td>{(page - 1) * perPage + (index + 1)}</td>
                            <td>{item.title || ""}</td>
                            <td>{item.artist || ""}</td>
                            <td>{item.category || "All"}</td>
                            <td>
                              <button
                                type="button"
                                id={`previewBtn_${item._id}`}
                                className={
                                  playingId === item._id
                                    ? "btn btn-sm btn-danger"
                                    : "btn btn-sm btn-outline-primary"
                                }
                                onClick={() => togglePreview(item)}
                              >
                                <i
                                  className={
                                    playingId === item._id
                                      ? "bi bi-stop-circle"
                                      : "bi bi-music-note-beamed"
                                  }
                                />{" "}
                                {playingId === item._id ? "Stop" : "Play"}
                              </button>
                            </td>
                            <td>
                              <img
                                src={item.image || ""}
                                onClick={() =>
                                  window.openAdminImagePreview?.(item.image || "", "Music Image")
                                }
                                alt={item.title || ""}
                                style={{ cursor: "pointer", width: 60, height: "auto", borderRadius: 4 }}
                              />
                            </td>
                            <td>
                              <button
                                className="btn btn-sm btn-primary me-1"
                                data-bs-toggle="modal"
                                data-bs-target={`#editModal_${page}_${index}`}
                              >
                                <i className="bi bi-pencil" /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger music-delete-btn"
                                data-record-id={item._id}
                                onClick={() => deleteTrack(item)}
                              >
                                <i className="bi bi-trash" /> Delete
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <audio ref={audioRef} hidden onEnded={() => setPlayingId(null)} />

                <div className="d-flex justify-content-between align-items-center mt-3">
                  <button
                    id="prevPage"
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Prev
                  </button>
                  <span id="pageInfo">
                    Page {page} | {totalPages}
                  </span>
                  <button
                    id="nextPage"
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </button>
                </div>

                <div id="musicModals">
                  {rows.map((item, index) => (
                    <EditMusicModal
                      key={`edit-${item._id}`}
                      item={item}
                      suffix={`_${page}_${index}`}
                      onSaved={() => setReloadToken((value) => value + 1)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddMusicForm({ onSaved }: { onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [category, setCategory] = useState("All");
  const [lyrics, setLyrics] = useState("");
  const [urlMode, setUrlMode] = useState(false);
  const [musicUrl, setMusicUrl] = useState("");
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [dropLabel, setDropLabel] = useState(DROP_PROMPT);
  const [saving, setSaving] = useState(false);
  const imageRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    const input = imageRef.current;
    if (!file || !input) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    setImageFile(file);
    setDropLabel(file.name);
  }, []);

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!title.trim() || !artist.trim() || !imageFile) {
        window.notify("All fields are required.", "warning");
        return;
      }
      if (urlMode) {
        if (!musicUrl.trim()) {
          window.notify("Please enter a music URL.", "warning");
          return;
        }
      } else {
        if (!musicFile) {
          window.notify("Please select a music file.", "warning");
          return;
        }
        if (!musicFile.type.startsWith("audio/")) {
          window.notify("Please upload a valid music file.", "warning");
          return;
        }
      }
      if (!imageFile.type.startsWith("image/")) {
        window.notify("Please upload a valid image file.", "warning");
        return;
      }

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("artist", artist.trim());
      formData.append("category", category);
      formData.append("lyrics", lyrics);
      formData.append("music_source_type", urlMode ? "url" : "file");
      if (urlMode) formData.append("music_url_input", musicUrl.trim());
      else if (musicFile) formData.append("music_file", musicFile);
      formData.append("image_file", imageFile);

      setSaving(true);
      try {
        const response = await fetch("/admin/api/add-music", { method: "POST", body: formData });
        const data = await read_action_response(response);
        if (!response.ok) {
          window.notify("Failed to add music.", "error");
          return;
        }
        window.notify(data?.message || "Music added.", "success");
        onSaved();
      } catch (error) {
        console.error(error);
        window.notify("Error adding music.", "error");
      } finally {
        setSaving(false);
      }
    },
    [artist, category, imageFile, lyrics, musicFile, musicUrl, onSaved, title, urlMode]
  );

  return (
    <form id="addMusicForm" onSubmit={submit}>
      <div className="mb-3">
        <label className="form-label" htmlFor="addTitle">
          Title <span className="text-danger">*</span>
        </label>
        <input id="addTitle" className="form-control" value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="addArtist">
          Artist <span className="text-danger">*</span>
        </label>
        <input id="addArtist" className="form-control" value={artist} onChange={(event) => setArtist(event.target.value)} />
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="addCategory">
          Category
        </label>
        <select id="addCategory" className="form-select" value={category} onChange={(event) => setCategory(event.target.value)}>
          {CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="addLyrics">
          Lyrics <small className="text-muted fw-normal">(supports LRC timestamps)</small>
        </label>
        <textarea id="addLyrics" className="form-control" rows={6} value={lyrics} onChange={(event) => setLyrics(event.target.value)} />
      </div>
      <div className="mb-3">
        <label className="form-label">Music Source</label>
        <div className="form-check form-switch mb-2">
          <input
            className="form-check-input"
            type="checkbox"
            role="switch"
            id="addMusicSourceToggle"
            checked={urlMode}
            onChange={(event) => setUrlMode(event.target.checked)}
          />
          <label className="form-check-label" htmlFor="addMusicSourceToggle" id="addMusicSourceLabel">
            {urlMode ? "From URL (convert to MP3)" : "Upload MP3 File"}
          </label>
        </div>
      </div>
      <div className={urlMode ? "mb-3 d-none" : "mb-3"} id="addMusicFileGroup">
        <label className="form-label">Music File</label>
        <input
          type="file"
          className="form-control"
          id="addMusicFile"
          accept="audio/*"
          onChange={(event) => setMusicFile(event.target.files?.[0] ?? null)}
        />
      </div>
      <div className={urlMode ? "mb-3" : "mb-3 d-none"} id="addMusicUrlGroup">
        <label className="form-label">Music URL</label>
        <input
          type="url"
          className="form-control"
          id="addMusicUrl"
          placeholder="https://example.com/song.mp3 or YouTube/SoundCloud link"
          value={musicUrl}
          onChange={(event) => setMusicUrl(event.target.value)}
        />
        <div className="form-text">
          Paste a direct audio URL or a YouTube/SoundCloud link. yt-dlp will convert it to MP3.
        </div>
      </div>
      <div className="mb-3 d-none d-md-block">
        <label className="form-label">
          Image File <span className="text-danger">*</span>
        </label>
        <div id="addDropZone" className="dropzone" onClick={() => imageRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
          <p>{dropLabel}</p>
          <input
            ref={imageRef}
            type="file"
            id="addImageFile"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setImageFile(file);
              setDropLabel(file ? file.name : DROP_PROMPT);
            }}
          />
        </div>
      </div>
      <div className="mb-3 d-md-none">
        <label className="form-label">
          Image File <span className="text-danger">*</span>
        </label>
        <input
          type="file"
          className="form-control"
          id="addImageFileMobile"
          accept="image/*"
          onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
        />
      </div>
      <div className="modal-footer px-0 pb-0">
        <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
          Cancel
        </button>
        <button type="submit" className="btn btn-success" id="addMusicBtn" disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

function EditMusicModal({
  item,
  suffix,
  onSaved,
}: {
  item: MusicItem;
  suffix: string;
  onSaved: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const syncAudioRef = useRef<HTMLAudioElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [title, setTitle] = useState(item.title || "");
  const [artist, setArtist] = useState(item.artist || "");
  const [category, setCategory] = useState(item.category || "All");
  const [lyrics, setLyrics] = useState(item.lyrics || "");
  const [urlMode, setUrlMode] = useState(false);
  const [musicUrl, setMusicUrl] = useState("");
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [dropLabel, setDropLabel] = useState(DROP_PROMPT);
  const [saving, setSaving] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncLines, setSyncLines] = useState<LyricsLine[]>([]);
  const [syncPlaying, setSyncPlaying] = useState(false);

  const toggleFullscreen = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.classList.toggle("modal-fullscreen");
    const isFull = dialog.classList.contains("modal-fullscreen");
    const body = dialog.querySelector(".modal-body") as HTMLElement | null;
    if (body) body.style.maxHeight = isFull ? "calc(100vh - 120px)" : "";
    setFullscreen(isFull);
  }, []);

  const openSync = useCallback(() => {
    setSyncLines(build_editor_lines(lyrics));
    setSyncOpen(true);
  }, [lyrics]);

  const closeSync = useCallback(() => {
    setLyrics(lines_to_lrc(syncLines));
    setSyncOpen(false);
    setSyncPlaying(false);
    if (syncAudioRef.current) {
      syncAudioRef.current.pause();
      syncAudioRef.current.currentTime = 0;
    }
  }, [syncLines]);

  const stampLine = useCallback((index: number) => {
    const audio = syncAudioRef.current;
    const time = audio?.currentTime ?? 0;
    setSyncLines((lines) => lines.map((line, lineIndex) => (lineIndex === index ? { ...line, time } : line)));
  }, []);

  const stampNext = useCallback(() => {
    const target = syncLines.findIndex((line) => line.time == null);
    if (target === -1) {
      window.notify("All lines already have a timestamp.", "info");
      return;
    }
    stampLine(target);
  }, [stampLine, syncLines]);

  const toggleSyncPreview = useCallback(async () => {
    const audio = syncAudioRef.current;
    if (!audio) return;
    if (!audio.src) audio.src = item.url || "";
    if (audio.paused) {
      try {
        await audio.play();
        setSyncPlaying(true);
      } catch {
        window.notify("Unable to play this track.", "error");
      }
    } else {
      audio.pause();
      audio.currentTime = 0;
      setSyncPlaying(false);
    }
  }, [item.url]);

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    const input = imageRef.current;
    if (!file || !input) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    setImageFile(file);
    setDropLabel(file.name);
  }, []);

  const save = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const nextLyrics = syncOpen ? lines_to_lrc(syncLines) : lyrics;
      if (!title.trim() || !artist.trim()) {
        window.notify("Title and Artist are required.", "warning");
        return;
      }
      if (!urlMode && musicFile && !musicFile.type.startsWith("audio/")) {
        window.notify("Please upload a valid music file.", "warning");
        return;
      }
      if (imageFile && !imageFile.type.startsWith("image/")) {
        window.notify("Please upload a valid image file.", "warning");
        return;
      }

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("artist", artist.trim());
      formData.append("category", category);
      formData.append("lyrics", nextLyrics);
      formData.append("music_source_type", urlMode ? "url" : "file");
      if (urlMode) {
        if (musicUrl.trim()) formData.append("music_url_input", musicUrl.trim());
      } else if (musicFile) {
        formData.append("music_file", musicFile);
      }
      if (imageFile) formData.append("image_file", imageFile);

      setSaving(true);
      try {
        const response = await fetch(`/admin/api/update-music/${item._id}`, {
          method: "PUT",
          body: formData,
        });
        const data = await read_action_response(response);
        if (!response.ok) {
          window.notify("Failed to update music.", "error");
          return;
        }
        window.notify(data?.message || "Music updated.", "success");
        hide_modal(modalRef.current);
        onSaved();
      } catch (error) {
        console.error(error);
        window.notify("Error updating music.", "error");
      } finally {
        setSaving(false);
      }
    },
    [
      artist,
      category,
      imageFile,
      item._id,
      lyrics,
      musicFile,
      musicUrl,
      onSaved,
      syncLines,
      syncOpen,
      title,
      urlMode,
    ]
  );

  return (
    <div ref={modalRef} className="modal fade" id={`editModal${suffix}`} tabIndex={-1} aria-hidden="true">
      <div ref={dialogRef} className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto">Edit Music</h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn edit-maximize-btn"
                data-target-modal={`editModal${suffix}`}
                aria-label="Maximize"
                title="Maximize"
                onClick={toggleFullscreen}
              >
                <i className={fullscreen ? "bi bi-fullscreen-exit" : "bi bi-arrows-fullscreen"} />
              </button>
              <button
                type="button"
                className="btn p-1 preview-header-btn"
                data-bs-dismiss="modal"
                aria-label="Close"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>
          <div className="modal-body">
            <form id={`editForm${suffix}`} onSubmit={save}>
              <div className="mb-3">
                <label className="form-label" htmlFor={`editTitle${suffix}`}>
                  Title <span className="text-danger">*</span>
                </label>
                <input id={`editTitle${suffix}`} className="form-control" value={title} onChange={(event) => setTitle(event.target.value)} />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor={`editArtist${suffix}`}>
                  Artist <span className="text-danger">*</span>
                </label>
                <input id={`editArtist${suffix}`} className="form-control" value={artist} onChange={(event) => setArtist(event.target.value)} />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor={`editCategory${suffix}`}>
                  Category
                </label>
                <select id={`editCategory${suffix}`} className="form-select" value={category} onChange={(event) => setCategory(event.target.value)}>
                  {CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label d-flex justify-content-between align-items-center gap-2">
                  <span>
                    Lyrics <small className="text-muted fw-normal">(supports LRC timestamps)</small>
                  </span>
                  <button
                    type="button"
                    className={syncOpen ? "btn btn-sm btn-outline-secondary active" : "btn btn-sm btn-outline-secondary"}
                    onClick={syncOpen ? closeSync : openSync}
                  >
                    <i className="bi bi-stopwatch" /> Sync timestamps
                  </button>
                </label>
                <textarea
                  id={`editLyrics${suffix}`}
                  className={syncOpen ? "form-control d-none" : "form-control"}
                  rows={6}
                  value={syncOpen ? lines_to_lrc(syncLines) : lyrics}
                  onChange={(event) => setLyrics(event.target.value)}
                  placeholder="Enter song lyrics or LRC, e.g. [00:12.00] Line one"
                />
                {syncOpen ? (
                  <>
                    <div className="lyrics-sync-toolbar mt-2">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={toggleSyncPreview}>
                          <i className={syncPlaying ? "bi bi-stop-circle" : "bi bi-play-circle"} />{" "}
                          {syncPlaying ? "Stop" : "Preview"}
                        </button>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={stampNext}>
                          <i className="bi bi-bookmark" /> Stamp next
                        </button>
                        <span className="text-muted small">
                          Play the song, then click a line&apos;s clock to stamp the current time.
                        </span>
                      </div>
                      <audio ref={syncAudioRef} hidden onEnded={() => setSyncPlaying(false)} />
                    </div>
                    <div className="lyrics-sync-editor mt-2">
                      {syncLines.map((line, index) => (
                        <div key={`line-${index}`} className="lyrics-sync-row">
                          <button
                            type="button"
                            className="lyrics-sync-time"
                            title="Stamp current playback time"
                            onClick={() => stampLine(index)}
                          >
                            {line.time != null ? format_lrc_time(line.time).replace(/[\[\]]/g, "") : "--:--.--"}
                          </button>
                          <input
                            className="lyrics-sync-text"
                            value={line.text}
                            onChange={(event) =>
                              setSyncLines((lines) =>
                                lines.map((item, lineIndex) =>
                                  lineIndex === index ? { ...item, text: event.target.value } : item
                                )
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
              <div className="mb-3">
                <label className="form-label">Music Source</label>
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    id={`editMusicSourceToggle${suffix}`}
                    checked={urlMode}
                    onChange={(event) => setUrlMode(event.target.checked)}
                  />
                  <label className="form-check-label" htmlFor={`editMusicSourceToggle${suffix}`}>
                    {urlMode ? "From URL (convert to MP3)" : "Upload MP3 File"}
                  </label>
                </div>
              </div>
              <div className={urlMode ? "mb-3 d-none" : "mb-3"}>
                <label className="form-label">Music File (leave blank to keep current)</label>
                <input
                  type="file"
                  className="form-control"
                  id={`editMusicFile${suffix}`}
                  accept="audio/*"
                  onChange={(event) => setMusicFile(event.target.files?.[0] ?? null)}
                />
              </div>
              <div className={urlMode ? "mb-3" : "mb-3 d-none"}>
                <label className="form-label">Music URL (leave blank to keep current)</label>
                <input
                  type="url"
                  className="form-control"
                  id={`editMusicUrl${suffix}`}
                  placeholder="https://example.com/song.mp3 or YouTube/SoundCloud link"
                  value={musicUrl}
                  onChange={(event) => setMusicUrl(event.target.value)}
                />
                <div className="form-text">
                  Paste a direct audio URL or a YouTube/SoundCloud link. yt-dlp will convert it to MP3.
                </div>
              </div>
              <div className="mb-3 d-none d-md-block">
                <label className="form-label">Image File (leave blank to keep current)</label>
                <div
                  id={`editDropZone${suffix}`}
                  className="dropzone"
                  onClick={() => imageRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleDrop}
                >
                  <p>{dropLabel}</p>
                  <input
                    ref={imageRef}
                    type="file"
                    id={`editImageFile${suffix}`}
                    accept="image/*"
                    hidden
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setImageFile(file);
                      setDropLabel(file ? file.name : DROP_PROMPT);
                    }}
                  />
                </div>
              </div>
              <div className="mb-3 d-md-none">
                <label className="form-label">Image File (leave blank to keep current)</label>
                <input
                  type="file"
                  className="form-control"
                  id={`editImageFileMobile${suffix}`}
                  accept="image/*"
                  onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
                />
              </div>
              <div className="modal-footer px-0 pb-0">
                <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" id={`editMusicBtn_${item._id}`} disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

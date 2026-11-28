import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { Clickable } from "@/components/site/Clickable";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

const MUSIC_CATEGORIES = [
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

const LYRICS_STYLES = `
  .lyrics-sync-toolbar {
    background: rgba(0, 0, 0, 0.03);
    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 8px;
    padding: 8px 10px;
  }
  .lyrics-sync-editor {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 320px;
    overflow-y: auto;
    padding: 8px;
    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 8px;
    background: #fff;
  }
  .lyrics-sync-row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 4px 6px;
    border-radius: 8px;
  }
  .lyrics-sync-row:hover {
    background: rgba(0, 0, 0, 0.04);
  }
  .lyrics-sync-time {
    flex-shrink: 0;
    margin-top: 2px;
    padding: 4px 8px;
    border-radius: 8px;
    border: 1px solid #ced4da;
    background: #f1f3f5;
    color: #0d6efd;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;
  }
  .lyrics-sync-time:hover {
    background: #0d6efd;
    color: #fff;
  }
  .lyrics-sync-text {
    flex: 1;
    padding: 4px 6px;
    border-radius: 8px;
    line-height: 1.6;
    word-break: break-word;
    outline: none;
    min-height: 22px;
  }
  .lyrics-sync-text:focus {
    background: rgba(13, 110, 253, 0.08);
    box-shadow: inset 0 0 0 1px rgba(13, 110, 253, 0.5);
  }
`;

export default async function AdminMusicPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_music"
      pathname="/admin/music"
      title="Admin | Music"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
      head={<style dangerouslySetInnerHTML={{ __html: LYRICS_STYLES }} />}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Music</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Maintenance
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Music
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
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
                          id="perPageSelect"
                          className="form-select form-select-sm admin-table-filter-select"
                          style={{ width: "auto" }}
                          defaultValue="10"
                        >
                          <option value="5">5</option>
                          <option value="10">10</option>
                          <option value="20">20</option>
                          <option value="50">50</option>
                          <option value="500">500</option>
                        </select>
                        <span>entries</span>
                      </div>
                      <input
                        id="searchInput"
                        type="search"
                        className="form-control form-control-sm admin-table-filter-input"
                        style={{ width: "220px" }}
                        placeholder="Search title or artist"
                      />
                      <select
                        id="orderSelect"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "150px" }}
                        defaultValue="desc"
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
                      >
                        <i className="bi bi-plus-circle" /> Add Music
                      </button>
                    </div>
                    <div
                      className="modal fade"
                      id="addMusicModal"
                      tabIndex={-1}
                      aria-labelledby="addMusicModalLabel"
                      aria-hidden="true"
                    >
                      <div className="modal-dialog">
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
                              >
                                <i className="bi bi-arrows-fullscreen" />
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
                            <form id="addMusicForm">
                              <div className="mb-3">
                                <label className="form-label">
                                  Title <span className="text-danger">*</span>
                                </label>
                                <input type="text" className="form-control" id="addTitle" required />
                              </div>
                              <div className="mb-3">
                                <label className="form-label">
                                  Artist <span className="text-danger">*</span>
                                </label>
                                <input type="text" className="form-control" id="addArtist" required />
                              </div>
                              <div className="mb-3">
                                <label className="form-label">Category</label>
                                <select className="form-select" id="addCategory" defaultValue="All">
                                  {MUSIC_CATEGORIES.map((category) => (
                                    <option key={category} value={category}>
                                      {category}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="mb-3">
                                <label className="form-label">Lyrics</label>
                                <textarea
                                  className="form-control"
                                  id="addLyrics"
                                  rows={6}
                                  placeholder="Enter song lyrics (optional)"
                                />
                              </div>
                              <div className="mb-3">
                                <label className="form-label">Music Source</label>
                                <div className="form-check form-switch mb-2">
                                  <input
                                    className="form-check-input"
                                    type="checkbox"
                                    role="switch"
                                    id="addMusicSourceToggle"
                                  />
                                  <label
                                    className="form-check-label"
                                    htmlFor="addMusicSourceToggle"
                                    id="addMusicSourceLabel"
                                  >
                                    Upload MP3 File
                                  </label>
                                </div>
                              </div>
                              <div className="mb-3" id="addMusicFileGroup">
                                <label className="form-label">
                                  Music File <span className="text-danger">*</span>
                                </label>
                                <input
                                  type="file"
                                  className="form-control"
                                  id="addMusicFile"
                                  accept="audio/*"
                                />
                              </div>
                              <div className="mb-3 d-none" id="addMusicUrlGroup">
                                <label className="form-label">
                                  Music URL <span className="text-danger">*</span>
                                </label>
                                <input
                                  type="url"
                                  className="form-control"
                                  id="addMusicUrl"
                                  placeholder="https://example.com/song.mp3 or YouTube/SoundCloud link"
                                />
                                <div className="form-text">
                                  Paste a direct audio URL or a YouTube/SoundCloud link. yt-dlp will
                                  convert it to MP3.
                                </div>
                              </div>
                              <div className="mb-3 d-none d-md-block">
                                <label className="form-label">
                                  Image File <span className="text-danger">*</span>
                                </label>
                                <div id="addDropZone" className="dropzone">
                                  <p>Drag &amp; Drop image here, or click to select</p>
                                  <input
                                    type="file"
                                    id="addImageFile"
                                    accept="image/*"
                                    hidden
                                    required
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
                                  required
                                />
                              </div>
                            </form>
                          </div>
                          <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                              Cancel
                            </button>
                            <Clickable
                              type="button"
                              className="btn btn-success"
                              id="addMusicBtn"
                              data-loading-text='<span class="spinner-border spinner-border-sm me-2"></span> Saving...'
                              code="addMusic()"
                            >
                              Save
                            </Clickable>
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
                          <th>Play</th>
                          <th>Image</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody id="musicTableBody">
                        <tr>
                          <td colSpan={6} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="d-flex justify-content-between align-items-center mt-3">
                    <button id="prevPage" className="btn btn-outline-secondary btn-sm">
                      Prev
                    </button>
                    <span id="pageInfo" />
                    <button id="nextPage" className="btn btn-outline-secondary btn-sm">
                      Next
                    </button>
                  </div>

                  <div id="musicModals" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}

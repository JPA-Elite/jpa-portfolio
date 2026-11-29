import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { MusicPanel } from "@/components/admin/MusicPanel";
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
      <MusicPanel />
    </AdminPage>
  );
}

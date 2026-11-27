import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { Clickable } from "@/components/site/Clickable";
import { ConfirmModal } from "@/components/site/Overlays";
import { SeoHead } from "@/components/site/SeoHead";
import { get_page_context } from "@/lib/page-context";
import { record_page_visit } from "@/lib/visit-tracking";

const COVER_ART =
  "https://res.cloudinary.com/dviqx0o48/image/upload/v1744089628/o388ezfg1maax9dcrgpj_zd1zyc.jpg";

const SOCIALS = [
  ["logo-facebook", "Facebook", "https://www.facebook.com/profile.php?id=100017724583212"],
  ["logo-linkedin", "LinkedIn", "https://www.linkedin.com/in/joshua-algadipe-53933924b/"],
  ["logo-github", "GitHub", "https://github.com/JPA-Elite"],
  ["mail-outline", "Email", "mailto:algadipej962@gmail.com"],
  ["call-outline", "Call", "tel:+639319127640"],
] as const;

export default async function MusicPage() {
  record_page_visit("/music");
  const ctx = await get_page_context("/music", "pages.music");

  return (
    <>
      <SeoHead seo={ctx.seo} />
      <PageStyles page_key="music" />
      <script
        type="module"
        src="https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.esm.js"
      />
      <script
        noModule
        src="https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.js"
      />

      <nav className="navbar">
        <div className="navbar-toggle nav-toggle" id="navbarToggle">
          <ion-icon name="menu-outline" className="navbar-toggle-icon" />
        </div>
        <div className="sidebar" id="sidebar">
          <ul id="mobileNavList">
            <li>
              <a href="/portfolio">
                <ion-icon name="person-outline" />
                Portfolio
              </a>
            </li>
            <li className="mobile-media-dropdown active">
              <button type="button" className="mobile-media-toggle" tabIndex={0}>
                <ion-icon name="folder-outline" />
                Media
                <ion-icon className="mobile-media-chevron" name="chevron-down-outline" />
              </button>
              <ul className="mobile-media-submenu">
                <li>
                  <a href="/gallery">
                    <ion-icon name="images-outline" />
                    Gallery
                  </a>
                </li>
                <li>
                  <a href="/vlog">
                    <ion-icon name="videocam-outline" />
                    Vlog
                  </a>
                </li>
                <li className="active">
                  <a href="/music">
                    <ion-icon name="musical-notes-outline" />
                    Music
                  </a>
                </li>
              </ul>
            </li>
            <li>
              <a href="/concern">
                <ion-icon name="chatbubbles-outline" />
                Concern
              </a>
            </li>
          </ul>
          <a className="sidebar-booknow-btn" href="/build">
            Build Now
          </a>
          <a className="sidebar-admin-btn" href="/admin/login" title="Admin Panel">
            <ion-icon name="settings-outline" />
            <span>Admin</span>
          </a>
        </div>
        <ul id="navbarMenu">
          <li>
            <a href="/portfolio">
              <ion-icon name="person-outline" />
              Portfolio
            </a>
          </li>
          <li className="media-dropdown active">
            <button type="button" className="media-dropdown-trigger">
              <ion-icon name="folder-outline" />
              Media
              <ion-icon name="chevron-down-outline" />
            </button>
            <div className="media-megamenu">
              <a href="/gallery" className="media-megamenu__item">
                <ion-icon name="images-outline" />
                <span>Gallery</span>
              </a>
              <a href="/vlog" className="media-megamenu__item">
                <ion-icon name="videocam-outline" />
                <span>Vlog</span>
              </a>
              <a href="/music" className="media-megamenu__item active">
                <ion-icon name="musical-notes-outline" />
                <span>Music</span>
              </a>
            </div>
          </li>
          <li>
            <a href="/concern">
              <ion-icon name="chatbubbles-outline" />
              Concern
            </a>
          </li>
          <li>
            <a href="/donation">
              <ion-icon name="heart-outline" />
              Donation
            </a>
          </li>
        </ul>
        <div className="navbarMenu2">
          <a className="booknow-btn" href="/build">
            Build Now
          </a>
          <div className="social-dropdown">
            <button className="social-dropdown-btn">
              <ion-icon name="share-social-outline" />
              <span>Socials</span>
              <ion-icon name="chevron-down-outline" className="dropdown-arrow" />
            </button>
            <ul className="social-icon">
              {SOCIALS.map(([icon, label, href]) => (
                <li key={label} className="social-icon__item">
                  <a className="social-icon__link" href={href} target="_blank" rel="noreferrer">
                    <ion-icon name={icon} />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="searchbar-container">
            <ion-icon name="search-outline" className="search-icon" />
            <Clickable
              as="input"
              type="text"
              id="navbarSearch"
              placeholder="Search music, artist, or album..."
              event="change"
              code="handleSearch(event.target.value)"
            />
            <Clickable as="span" className="clear-icon" code="clearSearch()">
              <ion-icon name="close-outline" />
            </Clickable>
          </div>
        </div>
      </nav>

      <main id="musicMain">
        <button className="music-list-tab" id="musicListTab" type="button" title="Minimize sidebar">
          <ion-icon name="chevron-back-outline" />
        </button>
        <div className="music-list">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 id="music-header">My Tracks</h2>
            <button
              id="categoryToggle"
              type="button"
              className="category-toggle-btn"
              aria-expanded="false"
              title="Toggle categories"
            >
              <span className="category-toggle__label">Categories</span>
              <ion-icon name="chevron-up-outline" className="category-toggle__icon" />
            </button>
          </div>
          <div className="category-tabs category-tabs--collapsed" id="categoryTabs" />
          <div className="dots-loader">
            <div className="dot" />
            <div className="dot" />
            <div className="dot" />
          </div>
          <div className="music-list-items" id="musicList" />
          <div className="pagination-controls">
            <Clickable className="page-btn" code="prevPage()">
              ← Prev
            </Clickable>
            <span className="page-info" id="pageInfo">
              Page 1 of 2
            </span>
            <Clickable className="page-btn" code="nextPage()">
              Next →
            </Clickable>
          </div>
        </div>

        <div
          className="album-section"
          id="albumSection"
          style={{ backgroundImage: `url('${COVER_ART}')` }}
        >
          <canvas id="beatVisualizer" />
          <div className="desk-player">
            <div className="tonearm" id="tonearm">
              <span className="tonearm-pivot" />
            </div>
            <div className="vinyl-disc" id="vinylDisc">
              <img id="coverImg" className="cover-img" src={COVER_ART} alt="Cover Art" />
            </div>
          </div>
          <div className="now-playing" id="nowPlaying">
            <ion-icon name="musical-notes-outline" /> Select a song
          </div>
          <div
            id="visualizerSettingsPanel"
            className="visualizer-settings"
            aria-hidden="true"
          >
            <div className="visualizer-settings__header">
              <h3>Visualizer Settings</h3>
              <button id="visualizerCloseBtn" type="button" aria-label="Close settings">
                ✕
              </button>
            </div>
            <div className="visualizer-off-toggle">
              <label htmlFor="vizOffToggle">Visualizer On</label>
              <label className="switch">
                <input type="checkbox" id="vizOffToggle" defaultChecked />
                <span className="slider" />
              </label>
            </div>
            <div className="visualizer-modes" id="visualizerModes">
              <button type="button" data-mode="Disco">Disco</button>
              <button type="button" data-mode="Jazz">Jazz</button>
              <button type="button" data-mode="Neon Wave">Neon Wave</button>
              <button type="button" data-mode="Cyberpunk">Cyberpunk</button>
              <button type="button" data-mode="Lo-fi">Lo-fi</button>
              <button type="button" data-mode="EDM">EDM</button>
              <button type="button" data-mode="Chill">Chill</button>
              <button type="button" data-mode="Custom">Custom Mode</button>
            </div>
            <div className="visualizer-settings__grid" id="visualizerCustomControls">
              <label>
                Hertz Range <input id="vizFreq" type="range" min="32" max="512" defaultValue="196" />
              </label>
              <label>
                Bass <input id="vizBass" type="range" min="0" max="30" defaultValue="10" />
              </label>
              <label>
                Treble <input id="vizTreble" type="range" min="0" max="30" defaultValue="8" />
              </label>
              <label>
                Sensitivity{" "}
                <input id="vizSensitivity" type="range" min="20" max="240" defaultValue="125" />
              </label>
              <label>
                Bar Count <input id="vizBars" type="range" min="16" max="180" defaultValue="72" />
              </label>
              <label>
                Speed <input id="vizSpeed" type="range" min="1" max="30" defaultValue="10" />
              </label>
              <label>
                Glow <input id="vizGlow" type="range" min="0" max="35" defaultValue="14" />
              </label>
              <label>
                Smoothness <input id="vizSmooth" type="range" min="0" max="95" defaultValue="70" />
              </label>
            </div>
          </div>
          <div
            id="visualizerSettingsBackdrop"
            className="visualizer-settings-backdrop"
            aria-hidden="true"
          />
        </div>
      </main>

      <footer className="player" id="player">
        <div className="left">
          <div className="cover-section">
            <img id="playerCoverImg" className="cover-img" src={COVER_ART} alt="Cover Art" />
            <div className="now-playing" id="playerNowPlaying">
              Select a song
            </div>
          </div>
          <div className="share-section">
            <button id="lyricsBtn" type="button" title="Lyrics" aria-label="Open lyrics">
              <ion-icon name="document-text-outline" />
            </button>
            <Clickable
              id="downloadBtn"
              code="downloadSong()"
              title="Download Song"
            >
              <ion-icon name="download-outline" />
            </Clickable>
            <Clickable id="copyLinkBtn" code="copyLink()" title="Copy Link">
              <ion-icon name="copy-outline" />
            </Clickable>
          </div>
        </div>
        <div className="center">
          <div className="progress-container">
            <span className="time" id="currentTime">
              0:00
            </span>
            <div className="progress-bar" id="progressBar">
              <div className="progress" id="progress" />
              <span className="progress-handle" id="progressHandle" />
            </div>
            <span className="time" id="totalDuration">
              0:00
            </span>
          </div>
        </div>
        <div className="right">
          <div className="controls">
            <Clickable
              code="prevSong()"
              className="icon-btn"
              title="Previous"
              aria-label="Previous track"
            >
              <ion-icon name="play-skip-back-outline" />
            </Clickable>
            <Clickable
              code="togglePlay()"
              id="playPauseBtn"
              className="icon-btn play-btn"
              title="Play"
              aria-label="Play"
            >
              <ion-icon name="play-outline" />
            </Clickable>
            <Clickable
              code="nextSong()"
              className="icon-btn"
              title="Next"
              aria-label="Next track"
            >
              <ion-icon name="play-skip-forward-outline" />
            </Clickable>
            <Clickable
              code="toggleShuffle()"
              id="shuffleBtn"
              className="icon-btn"
              title="Shuffle: Off"
              aria-label="Toggle shuffle"
            >
              <ion-icon name="shuffle-outline" />
            </Clickable>
            <div className="volume-container">
              <input
                type="range"
                className="volume-slider"
                min="0"
                max="100"
                defaultValue="100"
                id="volumeSlider"
              />
              <span className="volume-percentage" id="volumePercentage">
                100%
              </span>
            </div>
            <Clickable code="toggleAutoplay()" id="autoplayBtn" title="Toggle Autoplay">
              ♬
            </Clickable>
            <Clickable code="toggleFullscreen()" id="fullscreenBtn">
              ⛶
            </Clickable>
            <button
              id="visualizerSettingsBtn"
              className="icon-btn"
              type="button"
              title="Visualizer Settings"
              aria-label="Visualizer settings"
            >
              <ion-icon name="options-outline" />
            </button>
          </div>
        </div>
        <audio id="audioPlayer" />
      </footer>

      <div id="copyPopup">Copied to clipboard!</div>
      <div id="lyricsModal" className="lyrics-modal" aria-hidden="true">
        <div className="lyrics-modal__backdrop" data-lyrics-close />
        <aside
          className="lyrics-modal__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lyricsModalTitle"
          aria-describedby="lyricsModalContent"
        >
          <div className="lyrics-modal__header">
            <div className="lyrics-modal__heading">
              <span className="lyrics-modal__eyebrow">Lyrics</span>
              <h3 id="lyricsModalTitle">Select a song</h3>
              <p id="lyricsModalArtist" />
            </div>
            <button
              id="lyricsCloseBtn"
              className="lyrics-modal__close"
              type="button"
              aria-label="Close lyrics panel"
            >
              <ion-icon name="close-outline" />
            </button>
          </div>
          <div className="lyrics-modal__body">
            <div id="lyricsModalContent" className="lyrics-modal__content">
              No lyrics available.
            </div>
          </div>
        </aside>
      </div>

      <ConfirmModal />
      <PageScripts page_key="music" />
    </>
  );
}

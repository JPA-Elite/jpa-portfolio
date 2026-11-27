import { PROFILE_IMAGE } from "@/core/configurations";
import { Clickable } from "@/components/site/Clickable";

type Translate = (msgid: string) => string;

type SiteHeaderProps = {
  pathname: string;
  site: string;
  locale: string;
  t: Translate;
};

const MEDIA_PATHS = ["/gallery", "/vlog", "/music"];

function is_active(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function SiteHeader({ pathname, site, locale, t }: SiteHeaderProps) {
  const is_professional = site === "professional";
  const media_active = MEDIA_PATHS.some((path) => is_active(pathname, path));
  const flag_src =
    locale === "ceb" || locale === "fil_PH"
      ? "/static/images/ph_flag.webp"
      : "/static/images/en_flag.webp";
  const flag_alt =
    locale === "ceb" ? "Cebuano" : locale === "fil_PH" ? "Tagalog" : "English";

  return (
    <header>
      {is_professional ? (
        <a className="brand-lockup" href="/portfolio" aria-label="Joshua Algadipe — Portfolio">
          <img
            src={PROFILE_IMAGE}
            alt=""
            className="brand-lockup__avatar"
            loading="lazy"
            decoding="async"
          />
          <span className="brand-lockup__text">
            <strong>Joshua Algadipe</strong>
            <small>Software Engineer</small>
          </span>
        </a>
      ) : (
        <h1 id="animated-heading">My Portfolio</h1>
      )}
      <nav>
        <Clickable as="div" className="nav-toggle" id="toggleButton" code="toggleNav()">
          <ion-icon className="nav-toggle-icon" name="menu-outline" />
        </Clickable>
        {is_professional ? (
          <>
            <a className="mobile-brand" href="/portfolio" aria-label="Joshua Algadipe — Portfolio">
              <img
                src={PROFILE_IMAGE}
                alt=""
                className="mobile-brand__avatar"
                loading="lazy"
                decoding="async"
              />
              <span className="mobile-brand__text">
                <strong>Joshua Algadipe</strong>
              </span>
            </a>
            <a className="mobile-hire" href="/portfolio#contact">
              Hire Me
            </a>
          </>
        ) : null}

        <ul id="navList">
          {!is_professional ? (
            <>
              <li className={is_active(pathname, "/portfolio") ? "active" : ""}>
                <a href="/portfolio">
                  <ion-icon name="person-outline" />
                  Portfolio
                </a>
              </li>
              <li className={`media-dropdown ${media_active ? "active" : ""}`}>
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
                  <a href="/music" className="media-megamenu__item">
                    <ion-icon name="musical-notes-outline" />
                    <span>Music</span>
                  </a>
                </div>
              </li>
            </>
          ) : (
            <>
              <li>
                <a href="/portfolio#portfolio">
                  <ion-icon name="document-text-outline" />
                  Summary
                </a>
              </li>
              <li>
                <a href="/portfolio#about">
                  <ion-icon name="person-outline" />
                  About Me
                </a>
              </li>
              <li>
                <a href="/portfolio#resume">
                  <ion-icon name="reader-outline" />
                  Resume
                </a>
              </li>
              <li>
                <a href="/portfolio#key-projects">
                  <ion-icon name="rocket-outline" />
                  Projects
                </a>
              </li>
              <li>
                <a href="/portfolio#contact">
                  <ion-icon name="mail-outline" />
                  Contact
                </a>
              </li>
            </>
          )}
          {!is_professional ? (
            <li className={is_active(pathname, "/concern") ? "active" : ""}>
              <a href="/concern">
                <ion-icon name="chatbubbles-outline" />
                Concern
              </a>
            </li>
          ) : null}
        </ul>

        {is_professional ? (
          <div className="pro-header-actions">
            <a
              className="pro-social"
              href="https://www.linkedin.com/in/joshua-algadipe-53933924b/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <ion-icon name="logo-linkedin" />
            </a>
            <a
              className="pro-social"
              href="https://github.com/JPA-Elite"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
            >
              <ion-icon name="logo-github" />
            </a>
            <a className="hire-cta" href="/portfolio#contact">
              Hire Me
            </a>
          </div>
        ) : null}

        <div className="sidebar" id="sidebar">
          <ul id="mobileNavList">
            {!is_professional ? (
              <>
                <li className={is_active(pathname, "/portfolio") ? "active" : ""}>
                  <a href="/portfolio">
                    <ion-icon name="person-outline" />
                    Portfolio
                  </a>
                </li>
                <li className="mobile-media-dropdown">
                  <button type="button" className="mobile-media-toggle" tabIndex={0}>
                    <ion-icon name="folder-outline" />
                    Media
                    <ion-icon className="mobile-media-chevron" name="chevron-down-outline" />
                  </button>
                  <ul className="mobile-media-submenu">
                    <li className={is_active(pathname, "/gallery") ? "active" : ""}>
                      <a href="/gallery">
                        <ion-icon name="images-outline" />
                        Gallery
                      </a>
                    </li>
                    <li className={is_active(pathname, "/vlog") ? "active" : ""}>
                      <a href="/vlog">
                        <ion-icon name="videocam-outline" />
                        Vlog
                      </a>
                    </li>
                    <li className={is_active(pathname, "/music") ? "active" : ""}>
                      <a href="/music">
                        <ion-icon name="musical-notes-outline" />
                        Music
                      </a>
                    </li>
                  </ul>
                </li>
                <li className={is_active(pathname, "/concern") ? "active" : ""}>
                  <a href="/concern">
                    <ion-icon name="chatbubbles-outline" />
                    Concern
                  </a>
                </li>
              </>
            ) : (
              <>
                <li>
                  <a href="/portfolio#portfolio">
                    <ion-icon name="document-text-outline" />
                    Summary
                  </a>
                </li>
                <li>
                  <a href="/portfolio#about">
                    <ion-icon name="person-circle-outline" />
                    About Me
                  </a>
                </li>
                <li>
                  <a href="/portfolio#resume">
                    <ion-icon name="file-tray-full-outline" />
                    Resume
                  </a>
                </li>
                <li>
                  <a href="/portfolio#key-projects">
                    <ion-icon name="briefcase-outline" />
                    Projects
                  </a>
                </li>
                <li>
                  <a href="/portfolio#contact">
                    <ion-icon name="mail-outline" />
                    Contact
                  </a>
                </li>
              </>
            )}
          </ul>
          {!is_professional ? (
            <>
              <a className="sidebar-booknow-btn" href="/build">
                Build Now
              </a>
              <a className="sidebar-admin-btn" href="/admin/login" title="Admin Panel">
                <ion-icon name="settings-outline" />
                <span>Admin</span>
              </a>
            </>
          ) : (
            <>
              <a className="sidebar-booknow-btn" href="/portfolio#contact">
                Hire Me
              </a>
              <div className="sidebar-social-row">
                <a
                  href="https://www.linkedin.com/in/joshua-algadipe-53933924b/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                >
                  <ion-icon name="logo-linkedin" />
                </a>
                <a
                  href="https://github.com/JPA-Elite"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                >
                  <ion-icon name="logo-github" />
                </a>
              </div>
            </>
          )}
        </div>

        {!is_professional ? (
          <div className="language-selector">
            <a className="mobile-concern-btn" href="/concern">
              Concern
            </a>
            <a className="booknow-btn" href="/build">
              Build Now
            </a>
            <a className="donation-btn" href="/donation">
              <img src="/static/images/peso.webp" alt="donation" className="flag-icon" />
            </a>
            <div className="dropdown">
              <button className="lang-pill">
                <img src={flag_src} alt={flag_alt} className="pill-flag" />
                <ion-icon name="chevron-down-outline" className="pill-chevron" />
              </button>
              <div className="dropdown-content">
                <Clickable
                  as="a"
                  href="/change_language/en"
                  className={locale === "en" ? "active" : ""}
                  code='event.preventDefault(); changeLanguage("/change_language/en")'
                >
                  <img src="/static/images/en_flag.webp" alt="English" className="flag-icon" />
                  {t("English")}
                </Clickable>
                <Clickable
                  as="a"
                  href="/change_language/ceb"
                  className={locale === "ceb" ? "active" : ""}
                  code='event.preventDefault(); changeLanguage("/change_language/ceb")'
                >
                  <img src="/static/images/ph_flag.webp" alt="Cebuano" className="flag-icon" />
                  {t("Cebuano")}
                </Clickable>
                <Clickable
                  as="a"
                  href="/change_language/fil_PH"
                  className={locale === "fil_PH" ? "active" : ""}
                  code='event.preventDefault(); changeLanguage("/change_language/fil_PH")'
                >
                  <img src="/static/images/ph_flag.webp" alt="Tagalog" className="flag-icon" />
                  {t("Tagalog")}
                </Clickable>
              </div>
            </div>
          </div>
        ) : null}
      </nav>
    </header>
  );
}

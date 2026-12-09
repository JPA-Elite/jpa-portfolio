"use client";

import { useState, useRef, useEffect } from "react";
import { EN_FLAG_IMAGE, PH_FLAG_IMAGE, PROFILE_IMAGE } from "@/core/configurations";
import { SITE_AUTHOR, SITE_JOB_TITLE, SITE_LINKS } from "@/constants/site";
import { Clickable } from "@/components/site/Clickable";
import { use_site_main } from "@/components/site/site-main-context";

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
      ? PH_FLAG_IMAGE
      : EN_FLAG_IMAGE;
  const flag_alt =
    locale === "ceb" ? "Cebuano" : locale === "fil_PH" ? "Tagalog" : "English";

  const [mediaDropdownOpen, setMediaDropdownOpen] = useState(false);
  const [mobileMediaDropdownOpen, setMobileMediaDropdownOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const mediaDropdownRef = useRef<HTMLLIElement>(null);
  const mobileMediaDropdownRef = useRef<HTMLLIElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const navListRef = useRef<HTMLUListElement>(null);
  const spyRef = useRef<HTMLSpanElement>(null);
  const site_main = use_site_main();
  const [active_hash, set_active_hash] = useState("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (mediaDropdownRef.current && !mediaDropdownRef.current.contains(event.target as Node)) {
        setMediaDropdownOpen(false);
      }
      if (mobileMediaDropdownRef.current && !mobileMediaDropdownRef.current.contains(event.target as Node)) {
        setMobileMediaDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setNavOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const on_scroll = () => {
      header.classList.toggle("header-scrolled", window.scrollY > 10);
    };
    on_scroll();
    window.addEventListener("scroll", on_scroll, { passive: true });
    return () => window.removeEventListener("scroll", on_scroll);
  }, []);

  useEffect(() => {
    if (!is_professional) return;
    const main_el = site_main?.current;
    const list = navListRef.current;
    if (!main_el || !list) return;

    const spy = spyRef.current;
    const header_offset = () => (headerRef.current?.offsetHeight ?? 0) + 8;
    const section_ids = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[href*="#"]'))
      .map((anchor) => (anchor.getAttribute("href") ?? "").split("#")[1])
      .filter((id, index, all) => Boolean(id) && all.indexOf(id) === index)
      .filter((id) => main_el.querySelector(`section[id="${id}"]`));

    const position_spy = (hash: string) => {
      if (!spy || !hash) return;
      const link = list.querySelector<HTMLAnchorElement>(`a[href$="${hash}"]`);
      if (!link || window.innerWidth < 769) {
        spy.style.opacity = "0";
        return;
      }
      const link_rect = link.getBoundingClientRect();
      const list_rect = list.getBoundingClientRect();
      spy.style.opacity = "1";
      spy.style.width = `${link_rect.width}px`;
      spy.style.transform = `translateX(${link_rect.left - list_rect.left + list.scrollLeft}px)`;
    };

    let current_hash = "";

    const activate = (hash: string) => {
      current_hash = hash;
      set_active_hash(hash);
      position_spy(hash);
    };

    const scroll_to = (hash: string, smooth: boolean) => {
      const target = main_el.querySelector<HTMLElement>(hash);
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY - header_offset();
      window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    };

    const section_from_scroll = () => {
      const line = window.scrollY + header_offset() + window.innerHeight * 0.25;
      let current: string | null = null;
      for (const id of section_ids) {
        const section = main_el.querySelector<HTMLElement>(`section[id="${id}"]`);
        if (!section) continue;
        if (section.getBoundingClientRect().top + window.scrollY <= line) current = id;
      }
      return current;
    };

    let ticking = false;
    let locked: string | null = null;
    let lock_timer = 0;
    const on_scroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (locked) return;
        const id = section_from_scroll();
        if (id) activate(`#${id}`);
      });
    };

    const on_click = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[href*="#"]');
      if (!anchor) return;
      const url = new URL(anchor.href, window.location.origin);
      if (url.pathname !== window.location.pathname || !url.hash) return;
      event.preventDefault();
      activate(url.hash);
      locked = url.hash.replace("#", "");
      window.clearTimeout(lock_timer);
      lock_timer = window.setTimeout(() => {
        locked = null;
      }, 900);
      scroll_to(url.hash, true);
      history.pushState(null, "", url.pathname + url.search + url.hash);
      setNavOpen(false);
    };

    const on_resize = () => {
      position_spy(current_hash);
      on_scroll();
    };

    const list_links = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[href*="#"]'));
    const list_items = Array.from(list.querySelectorAll<HTMLElement>("li"));
    const list_contents = list_links.flatMap((link) => [link, ...Array.from(link.querySelectorAll("*"))]);
    const resize_observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
        position_spy(current_hash);
      });
    [...list_items, ...list_contents].forEach((element) => resize_observer?.observe(element));

    const reposition = () => position_spy(current_hash);
    let disposed = false;
    document.fonts?.ready.then(() => {
      if (!disposed) reposition();
    }).catch(() => undefined);
    document.fonts?.addEventListener("loadingdone", reposition);
    window.addEventListener("load", reposition);

    window.addEventListener("scroll", on_scroll, { passive: true });
    window.addEventListener("resize", on_resize);
    navRef.current?.addEventListener("click", on_click);

    const initial = window.location.hash;
    if (initial) {
      activate(initial);
      window.setTimeout(() => scroll_to(initial, false), 50);
    } else {
      on_scroll();
    }

    return () => {
      disposed = true;
      resize_observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", reposition);
      window.removeEventListener("load", reposition);
      window.removeEventListener("scroll", on_scroll);
      window.removeEventListener("resize", on_resize);
      navRef.current?.removeEventListener("click", on_click);
      window.clearTimeout(lock_timer);
    };
  }, [is_professional, site_main]);

  const change_language = (url: string) => {
    try {
      window.localStorage.removeItem("chatMessagesCache");
    } catch {
      return;
    }
    window.location.href = url;
  };

  const toggleNav = () => setNavOpen((prev) => !prev);
  const toggleMediaDropdown = () => setMediaDropdownOpen((prev) => !prev);
  const toggleMobileMediaDropdown = () => setMobileMediaDropdownOpen((prev) => !prev);
  const toggleLangDropdown = () => setLangDropdownOpen((prev) => !prev);

  return (
    <header ref={headerRef}>
      {is_professional ? (
        <a className="brand-lockup" href="/portfolio" aria-label={`${SITE_AUTHOR} — Portfolio`}>
          <img
            src={PROFILE_IMAGE}
            alt=""
            className="brand-lockup__avatar"
            loading="lazy"
            decoding="async"
          />
          <span className="brand-lockup__text">
            <strong>{SITE_AUTHOR}</strong>
            <small>{SITE_JOB_TITLE}</small>
          </span>
        </a>
      ) : (
        <span id="animated-heading" aria-hidden="true" />
      )}
      <nav>
        <Clickable as="div" className="nav-toggle" id="toggleButton" onAction={toggleNav}>
          <ion-icon className="nav-toggle-icon" name="menu-outline" />
        </Clickable>
        {is_professional ? (
          <>
            <a className="mobile-brand" href="/portfolio" aria-label={`${SITE_AUTHOR} — Portfolio`}>
              <img
                src={PROFILE_IMAGE}
                alt=""
                className="mobile-brand__avatar"
                loading="lazy"
                decoding="async"
              />
              <span className="mobile-brand__text">
                <strong>{SITE_AUTHOR}</strong>
              </span>
            </a>
            <a className="mobile-hire" href="/portfolio#contact">
              Hire Me
            </a>
          </>
        ) : null}

        <ul id="navList" ref={navListRef}>
          {is_professional ? <span ref={spyRef} className="nav-spy" aria-hidden="true" /> : null}
          {!is_professional ? (
            <>
              <li className={is_active(pathname, "/portfolio") ? "active" : ""}>
                <a href="/portfolio">
                  <ion-icon name="person-outline" />
                  Portfolio
                </a>
              </li>
              <li ref={mediaDropdownRef} className={`media-dropdown ${media_active ? "active" : ""} ${mediaDropdownOpen ? "is-open" : ""}`}>
                <button type="button" className="media-dropdown-trigger" onClick={toggleMediaDropdown}>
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
              <li className={active_hash === "#portfolio" ? "active" : ""}>
                <a href="/portfolio#portfolio">
                  <ion-icon name="document-text-outline" />
                  Summary
                </a>
              </li>
              <li className={active_hash === "#about" ? "active" : ""}>
                <a href="/portfolio#about">
                  <ion-icon name="person-outline" />
                  About Me
                </a>
              </li>
              <li className={active_hash === "#resume" ? "active" : ""}>
                <a href="/portfolio#resume">
                  <ion-icon name="reader-outline" />
                  Resume
                </a>
              </li>
              <li className={active_hash === "#key-projects" ? "active" : ""}>
                <a href="/portfolio#key-projects">
                  <ion-icon name="rocket-outline" />
                  Projects
                </a>
              </li>
              <li className={active_hash === "#contact" ? "active" : ""}>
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
              href={SITE_LINKS.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <ion-icon name="logo-linkedin" />
            </a>
            <a
              className="pro-social"
              href={SITE_LINKS.github}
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

        <div ref={navRef} className={`sidebar ${navOpen ? "active" : ""}`} id="sidebar">
          <ul id="mobileNavList">
            {!is_professional ? (
              <>
                <li className={is_active(pathname, "/portfolio") ? "active" : ""}>
                  <a href="/portfolio">
                    <ion-icon name="person-outline" />
                    Portfolio
                  </a>
                </li>
                <li ref={mobileMediaDropdownRef} className={`mobile-media-dropdown ${mobileMediaDropdownOpen ? "is-open" : ""}`}>
                  <button type="button" className="mobile-media-toggle" tabIndex={0} onClick={toggleMobileMediaDropdown}>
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
                <li className={active_hash === "#portfolio" ? "active" : ""}>
                  <a href="/portfolio#portfolio">
                    <ion-icon name="document-text-outline" />
                    Summary
                  </a>
                </li>
                <li className={active_hash === "#about" ? "active" : ""}>
                  <a href="/portfolio#about">
                    <ion-icon name="person-circle-outline" />
                    About Me
                  </a>
                </li>
                <li className={active_hash === "#resume" ? "active" : ""}>
                  <a href="/portfolio#resume">
                    <ion-icon name="file-tray-full-outline" />
                    Resume
                  </a>
                </li>
                <li className={active_hash === "#key-projects" ? "active" : ""}>
                  <a href="/portfolio#key-projects">
                    <ion-icon name="briefcase-outline" />
                    Projects
                  </a>
                </li>
                <li className={active_hash === "#contact" ? "active" : ""}>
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
            </>
          ) : (
            <>
              <a className="sidebar-booknow-btn" href="/portfolio#contact">
                Hire Me
              </a>
              <div className="sidebar-social-row">
                <a
                  href={SITE_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                >
                  <ion-icon name="logo-linkedin" />
                </a>
                <a
                  href={SITE_LINKS.github}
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
            <div ref={langDropdownRef} className={`dropdown ${langDropdownOpen ? "open" : ""}`}>
              <button className="lang-pill" onClick={toggleLangDropdown}>
                <img src={flag_src} alt={flag_alt} className="pill-flag" />
                <ion-icon name="chevron-down-outline" className="pill-chevron" />
              </button>
              <div className="dropdown-content">
                <Clickable
                  as="a"
                  href="/change_language/en"
                  className={locale === "en" ? "active" : ""}
                  onAction={(e) => { e.preventDefault(); change_language("/change_language/en"); }}
                >
                  <img src={EN_FLAG_IMAGE} alt="English" className="flag-icon" />
                  {t("English")}
                </Clickable>
                <Clickable
                  as="a"
                  href="/change_language/ceb"
                  className={locale === "ceb" ? "active" : ""}
                  onAction={(e) => { e.preventDefault(); change_language("/change_language/ceb"); }}
                >
                  <img src={PH_FLAG_IMAGE} alt="Cebuano" className="flag-icon" />
                  {t("Cebuano")}
                </Clickable>
                <Clickable
                  as="a"
                  href="/change_language/fil_PH"
                  className={locale === "fil_PH" ? "active" : ""}
                  onAction={(e) => { e.preventDefault(); change_language("/change_language/fil_PH"); }}
                >
                  <img src={PH_FLAG_IMAGE} alt="Tagalog" className="flag-icon" />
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

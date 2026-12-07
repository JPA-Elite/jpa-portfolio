"use client";

import { useSyncExternalStore } from "react";
import { IonIconsLoader } from "@/components/site/IonIconsLoader";
import { SiteModeToggle } from "@/components/site/SiteModeToggle";
import { get_server_theme, get_theme, subscribe_theme, toggle_theme } from "@/components/site/site-theme";

type Translate = (msgid: string) => string;

export function SiteFooter({
  site,
  t,
  professional_domain,
  social_domain,
  landing_domain,
}: {
  site: string;
  t: Translate;
  professional_domain: string;
  social_domain: string;
  landing_domain: string;
}) {
  const is_professional = site === "professional";
  const theme = useSyncExternalStore(subscribe_theme, get_theme, get_server_theme);

  return (
    <>
      <div className="social-footer" role="group" aria-label="Footer links and collaboration info">
        <div className="social-footer__header">
          <div className="social-footer__intro">
            <p className="social-footer__eyebrow">{t("Footer_Eyebrow")}</p>
            <h3 className="social-footer__title">{t("Footer_Title")}</h3>
            <p className="social-footer__subtitle">{t("Footer_Subtitle")}</p>
          </div>
          <div className="theme-switch social-footer__theme-switch">
            <span className="social-footer__theme-label">{t("Footer_Theme_Label")}</span>
            <button
              id="themeToggle"
              className="theme-toggle"
              type="button"
              aria-label="Toggle theme"
              aria-pressed={theme === "dark"}
              onClick={toggle_theme}
            >
              <ion-icon name="sunny-outline" className="light-icon" />
              <ion-icon name="moon-outline" className="dark-icon" />
            </button>
          </div>
        </div>

        <ul className="social-icon" aria-label="Social and contact links">
          <li className="social-icon__item">
            <a
              className="social-icon__link"
              href="https://www.facebook.com/profile.php?id=100017724583212"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <ion-icon name="logo-facebook" />
              <span className="social-icon__label">Facebook</span>
            </a>
          </li>
          <li className="social-icon__item">
            <a
              className="social-icon__link"
              href="https://www.linkedin.com/in/joshua-algadipe-53933924b/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <ion-icon name="logo-linkedin" />
              <span className="social-icon__label">LinkedIn</span>
            </a>
          </li>
          <li className="social-icon__item">
            <a
              className="social-icon__link"
              href="https://github.com/JPA-Elite"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
            >
              <ion-icon name="logo-github" />
              <span className="social-icon__label">GitHub</span>
            </a>
          </li>
          <li className="social-icon__item">
            <a className="social-icon__link" href="mailto:algadipej962@gmail.com" aria-label="Email">
              <ion-icon name="mail-outline" />
              <span className="social-icon__label">{t("Email")}</span>
            </a>
          </li>
          <li className="social-icon__item">
            <a className="social-icon__link" href="tel:+639319127640" aria-label="Call">
              <ion-icon name="call-outline" />
              <span className="social-icon__label">{t("Footer_Call_Label")}</span>
            </a>
          </li>
        </ul>

        <div className="social-footer__collab-grid">
          <a
            className="social-footer__collab"
            href="https://j-aldev.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="social-footer__collab-icon" aria-hidden="true">
              <ion-icon name="code-slash-outline" />
            </span>
            <span className="social-footer__collab-copy">
              <span className="social-footer__collab-label">{t("Footer_Co_Developer")}</span>
              <span className="social-footer__collab-name">J-AlDev</span>
              <span className="social-footer__collab-url">j-aldev.com</span>
            </span>
            <span className="social-footer__collab-action" aria-hidden="true">
              <ion-icon name="open-outline" />
            </span>
          </a>
          <a
            className="social-footer__collab"
            href="https://brocode-devs.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="social-footer__collab-icon" aria-hidden="true">
              <ion-icon name="code-slash-outline" />
            </span>
            <span className="social-footer__collab-copy">
              <span className="social-footer__collab-label">{t("Footer_Co_Developer")}</span>
              <span className="social-footer__collab-name">Brocode Devs</span>
              <span className="social-footer__collab-url">brocode-devs.vercel.app</span>
            </span>
            <span className="social-footer__collab-action" aria-hidden="true">
              <ion-icon name="open-outline" />
            </span>
          </a>
        </div>

        {!is_professional ? (
          <SiteModeToggle
            professional_domain={professional_domain}
            social_domain={social_domain}
            landing_domain={landing_domain}
          />
        ) : null}
      </div>

      
      <IonIconsLoader />
      <footer className="site-legal-footer">
        <p
          id="copyright"
          data-copyright-owner="Joshua Algadipe"
          data-copyright-rights={t("Footer_All_Rights_Reserved")}
        >
          {`\u00a9 ${new Date().getFullYear()} Joshua Algadipe. ${t("Footer_All_Rights_Reserved")}`}
        </p>
      </footer>
    </>
  );
}

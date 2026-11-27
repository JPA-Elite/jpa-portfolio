import { IonIconsLoader } from "@/components/site/IonIconsLoader";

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
            <button id="themeToggle" className="theme-toggle" type="button" aria-label="Toggle theme">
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
          <div className="social-footer__mode-toggle" id="modeToggleContainer" suppressHydrationWarning>
            <span className="social-footer__mode-label" id="modeToggleLabel">
              Switch to Professional Mode
            </span>
            <button
              id="modeToggleBtn"
              className="social-footer__mode-btn"
              type="button"
              aria-label="Toggle mode"
            >
              <ion-icon name="swap-horizontal-outline" />
            </button>
          </div>
        ) : null}
      </div>

      {!is_professional ? (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
  var container=document.getElementById("modeToggleContainer");
  var label=document.getElementById("modeToggleLabel");
  var btn=document.getElementById("modeToggleBtn");
  function hostPort(){return window.location.port?":"+window.location.port:"";}
  var professionalDomain=${JSON.stringify(professional_domain)};
  var socialDomain=${JSON.stringify(social_domain || landing_domain)};
  if(!container||!label||!btn)return;
  if(!professionalDomain||!socialDomain){container.style.display="none";return;}
  function isProfessional(){return window.location.hostname===professionalDomain;}
  function updateToggleUI(){label.textContent=isProfessional()?"Switch to Social Mode":"Switch to Professional Mode";}
  updateToggleUI();
  btn.addEventListener("click",function(){
    var target=isProfessional()?socialDomain:professionalDomain;
    window.location.href=window.location.protocol+"//"+target+hostPort()+window.location.pathname;
  });
})();`,
          }}
        />
      ) : null}
      <IonIconsLoader />
      <footer className="site-legal-footer">
        <p
          id="copyright"
          data-copyright-owner="Joshua Algadipe"
          data-copyright-rights={t("Footer_All_Rights_Reserved")}
        >
          {`\u00a9 2025 Joshua Algadipe. ${t("Footer_All_Rights_Reserved")}`}
        </p>
      </footer>
    </>
  );
}

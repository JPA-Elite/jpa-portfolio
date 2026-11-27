import { notFound } from "next/navigation";
import { SitePage } from "@/components/site/SitePage";
import { Clickable } from "@/components/site/Clickable";
import { get_page_context } from "@/lib/page-context";
import { BuiltAppService } from "@/Services/BuiltAppService";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { resolve_built_app_display } from "@/Services/PortfolioDisplayService";

export const dynamic = "force-dynamic";

const TECH_LABEL_KEYS: Record<string, string> = {
  engine: "App_Details_Tech_Engine",
  language: "App_Details_Tech_Language",
  framework: "App_Details_Tech_Framework",
  backend: "App_Details_Tech_Backend",
  database: "App_Details_Tech_Database",
  storage: "App_Details_Tech_Storage",
  platform: "App_Details_Tech_Platform",
  tooling: "App_Details_Tech_Tooling",
  custom: "App_Details_Tech_Custom",
};

const TECH_ICONS: Record<string, string> = {
  engine: "game-controller-outline",
  language: "code-slash-outline",
  framework: "layers-outline",
  backend: "server-outline",
  database: "albums-outline",
  storage: "archive-outline",
  platform: "phone-portrait-outline",
  tooling: "construct-outline",
};

function tech_count_label(count: number, t: (msgid: string) => string): string {
  if (count === 1) {
    return t("App_Details_Tech_Count_One") || "1 technology";
  }
  const template = t("App_Details_Tech_Count_Many");
  if (template && template !== "App_Details_Tech_Count_Many") {
    return template.replace("%(count)s", String(count));
  }
  return `${count} technologies`;
}

export default async function AppDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = new BuiltAppService(new BuiltAppRepository());

  try {
    await service.seed_default_built_apps_if_empty();
  } catch {
    void 0;
  }

  const app = await service.get_active_built_app_by_slug(slug);
  if (!app) {
    notFound();
  }

  const ctx = await get_page_context(`/apps/${slug}`, "pages.built_app_details", null);
  const app_data = resolve_built_app_display(app.to_dict(), ctx.locale);
  const app_name = String(app_data.name ?? "");

  const seo = await get_page_context(`/apps/${slug}`, "pages.built_app_details", {
    title: `${app_name} — Built Apps | Joshua Algadipe`,
    description: `${app_data.short_description || app_name} Learn more and download ${app_name}.`,
    keywords: `${app_name}, ${app_data.platform || ""} app, download, Joshua Algadipe, built apps`,
    image: String(app_data.icon_image_url || ""),
  });

  const other_apps = (await service.get_active_built_apps())
    .filter((candidate) => candidate.slug !== app.slug)
    .slice(0, 6)
    .map((candidate) => resolve_built_app_display(candidate.to_dict(), ctx.locale));

  const snapshots = (app_data.snapshots as Record<string, any>[]) ?? [];
  const technologies = (app_data.technologies as Record<string, any>[]) ?? [];
  const full_description = (app_data.full_description as string[]) ?? [];
  const share_url = `${ctx.protocol}://${ctx.host}/apps/${slug}`;

  const app_snapshots_gallery = snapshots.map((snapshot, index) => ({
    image_url: snapshot.image_url,
    title: `${app_name} — ${ctx.t("App_Details_Snapshots")} ${index + 1}`,
  }));

  const app_details_i18n = {
    shareDefaultTitle: ctx.t("App_Share_Default_Title"),
    shareDefaultText: ctx.t("App_Share_Default_Text"),
    shareStateShared: ctx.t("Share_State_Shared"),
    shareStateShare: ctx.t("Action_Share"),
    shareStateCopied: ctx.t("Share_State_Copied"),
    shareStateError: ctx.t("Share_State_Error"),
    sharePromptCopyLink: ctx.t("Share_Copy_Link_Prompt"),
  };

  return (
    <SitePage
      page_key="app_details"
      pathname={`/apps/${slug}`}
      site={ctx.site}
      locale={ctx.locale}
      t={ctx.t}
      seo={seo.seo}
      extra_globals={{
        appSnapshotsGallery: app_snapshots_gallery,
        appDetailsI18n: app_details_i18n,
      }}
    >
      <div className="app-details">
        <nav className="app-details__breadcrumb">
          <a href="/portfolio#built-apps">
            <ion-icon name="arrow-back-outline" aria-hidden="true" />
            {ctx.t("App_Details_Back_To_Apps")}
          </a>
        </nav>

        <header className="app-details__hero">
          <div className="app-details__icon">
            {app_data.icon_image_url ? (
              <img
                src={String(app_data.icon_image_url)}
                alt={`${app_name} icon`}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <ion-icon name={String(app_data.icon || "apps-outline")} aria-hidden="true" />
            )}
          </div>
          <div className="app-details__head">
            <h1>{app_name}</h1>
            <div className="app-details__meta">
              <span
                className={`store-card__platform store-card__platform--${String(
                  app_data.platform || "",
                ).toLowerCase()}`}
              >
                {app_data.platform === "Mobile" ? (
                  <ion-icon name="phone-portrait-outline" aria-hidden="true" />
                ) : (
                  <ion-icon name="desktop-outline" aria-hidden="true" />
                )}
                {String(app_data.platform ?? "")}
              </span>
              <span className="app-details__version">
                {String(app_data.version ?? "")} • {ctx.t("Built_Apps_Free")}
              </span>
            </div>
            {app_data.download_url ? (
              <a
                href={String(app_data.download_url)}
                className="app-details__download"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="download-outline" aria-hidden="true" />
                {ctx.t("App_Details_Download")}
              </a>
            ) : (
              <>
                <span
                  className="app-details__download app-details__download--disabled"
                  aria-disabled="true"
                >
                  <ion-icon name="hourglass-outline" aria-hidden="true" />
                  {ctx.t("App_Details_Download_Soon")}
                </span>
                <p className="app-details__download-hint">
                  <ion-icon name="sparkles-outline" aria-hidden="true" />
                  {ctx.t("App_Details_Download_Soon_Hint")}
                </p>
              </>
            )}
          </div>
          <aside
            className="app-details__reactions"
            data-app-actions
            data-app-id={String(app_data.id ?? "")}
            aria-label={app_name}
          >
            <div className="app-details__split-card">
              <span className="app-details__ratio-fill" data-app-ratio-fill hidden />
              <button
                type="button"
                className="app-details__half app-details__half--like"
                data-app-vote="1"
                aria-label={`${ctx.t("Action_Like")} ${app_name}`}
              >
                <ion-icon name="thumbs-up-outline" aria-hidden="true" />
                <span className="app-details__half-count" data-app-like-count>
                  0
                </span>
                <span className="app-details__half-label">{ctx.t("Action_Like")}</span>
              </button>
              <span className="app-details__split-divider" aria-hidden="true" />
              <button
                type="button"
                className="app-details__half app-details__half--dislike"
                data-app-vote="0"
                aria-label={`${ctx.t("Action_Dislike")} ${app_name}`}
              >
                <ion-icon name="thumbs-down-outline" aria-hidden="true" />
                <span className="app-details__half-count" data-app-dislike-count>
                  0
                </span>
                <span className="app-details__half-label">{ctx.t("Action_Dislike")}</span>
              </button>
            </div>
            <button
              type="button"
              className="app-details__share-wide"
              data-app-share
              data-share-title={app_name}
              data-share-text={ctx.t("App_Share_Default_Text")}
              data-share-url={share_url}
              aria-label={`${ctx.t("Action_Share")} ${app_name}`}
            >
              <ion-icon name="share-social-outline" aria-hidden="true" />
              <span className="action-state-label">{ctx.t("Action_Share")}</span>
            </button>
          </aside>
        </header>

        <section className="app-details__section" aria-labelledby="appSnapshotsTitle">
          <div className="app-details__snap-head">
            <h2 id="appSnapshotsTitle">{ctx.t("App_Details_Snapshots")}</h2>
            {snapshots.length ? (
              <span className="app-details__snap-count" data-app-slideshow-count>
                1 / {snapshots.length}
              </span>
            ) : null}
          </div>
          {snapshots.length ? (
            <>
              <div className="app-details__slideshow" data-app-slideshow>
                <button
                  type="button"
                  className="app-details__slide-btn app-details__slide-btn--prev"
                  data-app-slideshow-prev
                  aria-label={ctx.t("Slider_Previous_Image")}
                >
                  <ion-icon name="chevron-back-outline" aria-hidden="true" />
                </button>
                <div
                  className="app-details__slideshow-viewport"
                  data-app-slideshow-track
                  tabIndex={0}
                  aria-label={ctx.t("App_Details_Snapshots")}
                >
                  {snapshots.map((snapshot, index) => (
                    <figure key={index} className="app-details__slide" data-app-slide>
                      <div className="app-details__slide-media">
                        {snapshot.image_url ? (
                          <Clickable
                            as="img"
                            src={String(snapshot.image_url)}
                            alt={`${app_name} ${ctx.t("App_Details_Snapshot_Label")} ${index + 1}`}
                            loading="lazy"
                            decoding="async"
                            code={`openImageGalleryModal(${JSON.stringify(app_snapshots_gallery)}, ${index})`}
                          />
                        ) : (
                          <div className="app-details__snapshot-placeholder">
                            <ion-icon name="image-outline" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <figcaption>
                        {app_name} {ctx.t("App_Details_Snapshot_Label")} {index + 1} /{" "}
                        {snapshots.length}
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <button
                  type="button"
                  className="app-details__slide-btn app-details__slide-btn--next"
                  data-app-slideshow-next
                  aria-label={ctx.t("Slider_Next_Image")}
                >
                  <ion-icon name="chevron-forward-outline" aria-hidden="true" />
                </button>
              </div>
              <div className="app-details__slideshow-foot">
                <div
                  className="app-details__dots"
                  data-app-slideshow-dots
                  role="tablist"
                  aria-label={ctx.t("App_Details_Snapshots")}
                />
              </div>
            </>
          ) : (
            <div className="app-details__more-empty">
              <span className="app-details__more-empty-icon">
                <ion-icon name="image-outline" aria-hidden="true" />
              </span>
              <strong>{ctx.t("App_Details_Snapshots")}</strong>
              <p>{ctx.t("App_Details_More_Apps_Empty_Text")}</p>
            </div>
          )}
        </section>

        <section className="app-details__section" aria-labelledby="appAboutTitle">
          <h2 id="appAboutTitle">{ctx.t("App_Details_About")}</h2>
          {full_description.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>

        {technologies.length ? (
          <section
            className="app-details__section app-details__section--tech"
            aria-labelledby="appTechTitle"
          >
            <div className="app-details__tech-head">
              <h2 id="appTechTitle">{ctx.t("App_Details_Technologies")}</h2>
              <span className="app-details__tech-count">
                {tech_count_label(technologies.length, ctx.t)}
              </span>
            </div>
            <div className="app-details__tech-list" data-tech-reveal>
              {technologies.map((tech, index) => {
                const key = String(tech.key || "custom");
                const label =
                  key === "custom"
                    ? tech.label || ctx.t(TECH_LABEL_KEYS.custom)
                    : ctx.t(TECH_LABEL_KEYS[key] ?? TECH_LABEL_KEYS.custom) ||
                      tech.label ||
                      ctx.t(TECH_LABEL_KEYS.custom);
                const icon =
                  key === "custom"
                    ? tech.icon || "pricetag-outline"
                    : TECH_ICONS[key] || "pricetag-outline";
                return (
                  <div
                    key={index}
                    className={`app-details__tech-row app-details__tech-row--${key}`}
                    data-tech-row
                  >
                    <span className="app-details__tech-icon">
                      <ion-icon name={icon} aria-hidden="true" />
                    </span>
                    <span className="app-details__tech-label">{label}</span>
                    <span className="app-details__tech-leader" aria-hidden="true" />
                    <span className="app-details__tech-value">{String(tech.value ?? "")}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="app-details__section" aria-labelledby="appMoreTitle">
          <h2 id="appMoreTitle">{ctx.t("App_Details_More_Apps")}</h2>
          {other_apps.length ? (
            <div className="app-details__more-grid">
              {other_apps.map((other) => (
                <a
                  key={String(other.slug)}
                  href={`/apps/${other.slug}`}
                  className="app-details__more-card"
                >
                  <span className="app-details__more-icon">
                    {other.icon_image_url ? (
                      <img
                        src={String(other.icon_image_url)}
                        alt={`${other.name} icon`}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <ion-icon name={String(other.icon || "apps-outline")} aria-hidden="true" />
                    )}
                  </span>
                  <span className="app-details__more-meta">
                    <strong>{String(other.name ?? "")}</strong>
                    <small>
                      {String(other.platform ?? "")} • {String(other.version ?? "")}
                    </small>
                  </span>
                  <ion-icon name="chevron-forward-outline" aria-hidden="true" />
                </a>
              ))}
            </div>
          ) : (
            <div className="app-details__more-empty">
              <span className="app-details__more-empty-icon">
                <ion-icon name="rocket-outline" aria-hidden="true" />
              </span>
              <strong>{ctx.t("App_Details_More_Apps_Empty_Title")}</strong>
              <p>{ctx.t("App_Details_More_Apps_Empty_Text")}</p>
            </div>
          )}
        </section>
      </div>
    </SitePage>
  );
}

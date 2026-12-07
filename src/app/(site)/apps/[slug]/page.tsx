import { notFound } from "next/navigation";
import { SitePage } from "@/components/site/SitePage";
import {
  AppReactions,
  AppSnapshots,
  AppTechList,
} from "@/components/site/AppDetailsInteractions";
import type {
  AppDetailsLabels,
  AppTechRow,
} from "@/components/site/AppDetailsInteractions";
import { get_page_context } from "@/lib/page-context";
import { SITE_AUTHOR } from "@/constants/site";
import { BuiltAppService } from "@/Services/BuiltAppService";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { resolve_built_app_display } from "@/Services/PortfolioDisplayService";
import { media_src } from "@/utils/media-url";
import { seo_metadata } from "@/site/metadata";
import type { PageSeo } from "@/site/seo";
import { cache } from "react";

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

function app_with_media_urls(app: Record<string, any>): Record<string, any> {
  const snapshots = Array.isArray(app.snapshots)
    ? app.snapshots.map((snapshot: Record<string, any>) => ({
        ...snapshot,
        image_url: media_src(snapshot.image_url),
      }))
    : [];
  return {
    ...app,
    icon_image_url: media_src(app.icon_image_url),
    snapshots,
  };
}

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

const load_built_app = cache(async (slug: string) => {
  const service = new BuiltAppService(new BuiltAppRepository());

  try {
    await service.seed_default_built_apps_if_empty();
  } catch {
    void 0;
  }

  return service.get_active_built_app_by_slug(slug);
});

function app_schema(seo: PageSeo, app_data: Record<string, any>, app_name: string): void {
  const structured = seo.structured_data;
  const graph = structured?.["@graph"];
  if (!Array.isArray(graph) || !seo.canonical) {
    return;
  }
  let origin = "";
  try {
    origin = new URL(seo.canonical).origin;
  } catch {
    origin = "";
  }
  const application: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    "@id": `${seo.canonical}#application`,
    name: app_name,
    description: String(app_data.short_description || app_data.full_description?.[0] || app_name),
    applicationCategory: "Application",
    operatingSystem: String(app_data.platform || "Web"),
    url: seo.canonical,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
  if (seo.image) {
    application.image = seo.image;
  }
  const screenshots = (Array.isArray(app_data.snapshots) ? app_data.snapshots : [])
    .map((snapshot: Record<string, any>) => String(snapshot.image_url || ""))
    .filter(Boolean)
    .slice(0, 6)
    .map((url: string) =>
      url.startsWith("http://") || url.startsWith("https://")
        ? url
        : `${origin}${url.startsWith("/") ? url : `/${url}`}`,
    );
  if (screenshots.length) {
    application.screenshot = screenshots;
  }
  if (app_data.version) {
    application.softwareVersion = String(app_data.version);
  }
  graph.push(application);
  if (origin) {
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${seo.canonical}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Portfolio",
          item: `${origin}/portfolio`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Built Apps",
          item: `${origin}/portfolio#built-apps`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: app_name,
          item: seo.canonical,
        },
      ],
    });
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const app = await load_built_app(slug);
  if (!app) {
    return {};
  }
  const ctx = await get_page_context(`/apps/${slug}`, "pages.built_app_details", null);
  const app_data = app_with_media_urls(resolve_built_app_display(app.to_dict(), ctx.locale));
  const app_name = String(app_data.name ?? "");
  const seo = await get_page_context(`/apps/${slug}`, "pages.built_app_details", {
    title: `${app_name} — Built Apps | ${SITE_AUTHOR}`,
    description: `${app_data.short_description || app_name} Learn more and download ${app_name}.`,
    keywords: `${app_name}, ${app_data.platform || ""} app, download, ${SITE_AUTHOR}, built apps`,
    image: String(app_data.icon_image_url || ""),
  });
  return seo_metadata(seo.seo);
}

export default async function AppDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const app = await load_built_app(slug);
  if (!app) {
    notFound();
  }

  const ctx = await get_page_context(`/apps/${slug}`, "pages.built_app_details", null);
  const app_data = app_with_media_urls(
    resolve_built_app_display(app.to_dict(), ctx.locale),
  );
  const app_name = String(app_data.name ?? "");

  const seo = await get_page_context(`/apps/${slug}`, "pages.built_app_details", {
    title: `${app_name} — Built Apps | ${SITE_AUTHOR}`,
    description: `${app_data.short_description || app_name} Learn more and download ${app_name}.`,
    keywords: `${app_name}, ${app_data.platform || ""} app, download, ${SITE_AUTHOR}, built apps`,
    image: String(app_data.icon_image_url || ""),
  });
  app_schema(seo.seo, app_data, app_name);

  const service = new BuiltAppService(new BuiltAppRepository());
  const other_apps = (await service.get_active_built_apps())
    .filter((candidate) => candidate.slug !== app.slug)
    .slice(0, 6)
    .map((candidate) =>
      app_with_media_urls(resolve_built_app_display(candidate.to_dict(), ctx.locale)),
    );

  const snapshots = (app_data.snapshots as Record<string, any>[]) ?? [];
  const technologies = (app_data.technologies as Record<string, any>[]) ?? [];
  const full_description = (app_data.full_description as string[]) ?? [];
  const share_url = `${ctx.protocol}://${ctx.host}/apps/${slug}`;

  const app_snapshots_gallery = snapshots.map((snapshot, index) => ({
    image_url: snapshot.image_url,
    title: `${app_name} — ${ctx.t("App_Details_Snapshots")} ${index + 1}`,
  }));

  const app_details_i18n: AppDetailsLabels = {
    like: ctx.t("Action_Like"),
    dislike: ctx.t("Action_Dislike"),
    share: ctx.t("Action_Share"),
    shareDefaultTitle: ctx.t("App_Share_Default_Title"),
    shareDefaultText: ctx.t("App_Share_Default_Text"),
    shareStateShared: ctx.t("Share_State_Shared"),
    shareStateCopied: ctx.t("Share_State_Copied"),
    shareStateError: ctx.t("Share_State_Error"),
    sharePromptCopyLink: ctx.t("Share_Copy_Link_Prompt"),
    snapshots: ctx.t("App_Details_Snapshots"),
    snapshotLabel: ctx.t("App_Details_Snapshot_Label"),
    previous: ctx.t("Slider_Previous_Image"),
    next: ctx.t("Slider_Next_Image"),
  };

  const tech_rows: AppTechRow[] = technologies.map((tech) => {
    const key = String(tech.key || "custom");
    const label =
      key === "custom"
        ? tech.label || ctx.t(TECH_LABEL_KEYS.custom)
        : ctx.t(TECH_LABEL_KEYS[key] ?? TECH_LABEL_KEYS.custom) ||
          tech.label ||
          ctx.t(TECH_LABEL_KEYS.custom);
    const icon =
      key === "custom" ? tech.icon || "pricetag-outline" : TECH_ICONS[key] || "pricetag-outline";
    return {
      key,
      icon: String(icon),
      label: String(label ?? ""),
      value: String(tech.value ?? ""),
    };
  });

  return (
    <SitePage
      page_key="app_details"
      pathname={`/apps/${slug}`}
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={seo.seo}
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
          <AppReactions
            app_id={String(app_data.id ?? "")}
            app_name={app_name}
            share_url={share_url}
            labels={app_details_i18n}
          />
        </header>

        <AppSnapshots
          app_name={app_name}
          snapshots={snapshots}
          gallery={app_snapshots_gallery}
          labels={app_details_i18n}
          empty_text={ctx.t("App_Details_More_Apps_Empty_Text")}
        />

        <section className="app-details__section" aria-labelledby="appAboutTitle">
          <h2 id="appAboutTitle">{ctx.t("App_Details_About")}</h2>
          {full_description.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>

        {tech_rows.length ? (
          <AppTechList
            title={ctx.t("App_Details_Technologies")}
            count_label={tech_count_label(technologies.length, ctx.t)}
            rows={tech_rows}
          />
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

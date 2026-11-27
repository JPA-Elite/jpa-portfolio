import { SitePage } from "@/components/site/SitePage";
import { Clickable } from "@/components/site/Clickable";
import { get_page_context } from "@/lib/page-context";
import { get_profile_data } from "@/lib/profile-data";
import { PROFILE_IMAGE, PROFILE_IMAGE_GIF, RESUME_PDF } from "@/core/configurations";
import { gettext } from "@/core/getText";
import { record_page_visit } from "@/lib/visit-tracking";

export const dynamic = "force-dynamic";

type Translate = (msgid: string) => string;

const DEVICON = "https://cdn.jsdelivr.net/gh/devicons/devicon/icons";

type Skill = { name: string; percent: number; icon: string; opacity?: number };

const TECHNICAL_CARDS: { title: string; skills: Skill[] }[] = [
  {
    title: "🎨 Frontend Development",
    skills: [
      { name: "HTML", percent: 95, icon: `${DEVICON}/html5/html5-original.svg` },
      { name: "CSS", percent: 93, icon: `${DEVICON}/css3/css3-original.svg` },
      { name: "JavaScript", percent: 90, icon: `${DEVICON}/javascript/javascript-original.svg` },
      { name: "TypeScript", percent: 85, icon: `${DEVICON}/typescript/typescript-original.svg` },
      { name: "jQuery", percent: 82, icon: `${DEVICON}/jquery/jquery-original.svg` },
      { name: "AJAX", percent: 80, icon: `${DEVICON}/apache/apache-original.svg`, opacity: 0.7 },
    ],
  },
  {
    title: "⚙️ App Development",
    skills: [
      { name: "Node.js", percent: 60, icon: `${DEVICON}/nodejs/nodejs-original.svg` },
      { name: "PHP", percent: 84, icon: `${DEVICON}/php/php-original.svg` },
      { name: "Java", percent: 82, icon: `${DEVICON}/java/java-original.svg` },
      { name: "Python", percent: 80, icon: `${DEVICON}/python/python-original.svg` },
      { name: "SQL", percent: 78, icon: `${DEVICON}/mysql/mysql-original.svg` },
      { name: "MySQL", percent: 80, icon: `${DEVICON}/mysql/mysql-original.svg` },
      { name: "Postgres", percent: 72, icon: `${DEVICON}/postgresql/postgresql-original.svg` },
    ],
  },
];

const FRAMEWORK_CARDS: { title: string; skills: Skill[] }[] = [
  {
    title: "💻 Frontend Frameworks",
    skills: [
      { name: "Angular", percent: 88, icon: `${DEVICON}/angular/angular-original.svg` },
      { name: "Vue.js", percent: 85, icon: `${DEVICON}/vuejs/vuejs-original.svg` },
      { name: "Next.js", percent: 87, icon: `${DEVICON}/nextjs/nextjs-original.svg` },
      { name: "Tailwind CSS", percent: 90, icon: `${DEVICON}/tailwindcss/tailwindcss-original.svg` },
    ],
  },
  {
    title: "⚙️ App Frameworks",
    skills: [
      { name: "Laravel", percent: 89, icon: `${DEVICON}/laravel/laravel-original.svg` },
      { name: "Spring Boot", percent: 78, icon: `${DEVICON}/spring/spring-original.svg` },
      { name: "Flask", percent: 80, icon: `${DEVICON}/flask/flask-original.svg` },
    ],
  },
];

const TOOL_CARDS: { title: string; skills: Skill[] }[] = [
  {
    title: "🧠 Developer Tools",
    skills: [
      { name: "Git", percent: 95, icon: `${DEVICON}/git/git-original.svg` },
      { name: "Bitbucket", percent: 85, icon: `${DEVICON}/bitbucket/bitbucket-original.svg` },
      { name: "Postman API", percent: 90, icon: `${DEVICON}/postman/postman-original.svg` },
      { name: "Swagger API", percent: 88, icon: `${DEVICON}/swagger/swagger-original.svg` },
      { name: "ESLint", percent: 80, icon: `${DEVICON}/eslint/eslint-original.svg` },
      { name: "Figma", percent: 83, icon: `${DEVICON}/figma/figma-original.svg` },
      { name: "CMD", percent: 92, icon: `${DEVICON}/bash/bash-original.svg` },
      { name: "Make", percent: 78, icon: `${DEVICON}/linux/linux-original.svg` },
    ],
  },
  {
    title: "☁️ Others",
    skills: [
      { name: "Docker", percent: 60, icon: `${DEVICON}/docker/docker-original.svg` },
      { name: "Pusher", percent: 75, icon: "" },
      { name: "Agile", percent: 88, icon: `${DEVICON}/jira/jira-original.svg` },
      { name: "SSH", percent: 80, icon: `${DEVICON}/ssh/ssh-original.svg` },
      { name: "ngrok", percent: 80, icon: `${DEVICON}/ngrok/ngrok-original.svg` },
    ],
  },
];

const CERTIFICATIONS = [
  ["cert1.webp", "Angular Basic Certificate"],
  ["cert2.webp", "Java Basic Certificate"],
  ["cert3.webp", "Javascript Basic Certificate"],
  ["cert4.webp", "SQL Basic Certificate"],
  ["cert5.webp", "Analyze Data with Python Certificate"],
  ["cert6.webp", "Learn Basic Statistics with Python Certificate"],
  ["cert7.webp", "Using HTML and CSS to Design a Website Certificate"],
  ["cert8.webp", "Build Python Web Apps with Flask Certificate"],
  ["cert9.webp", "Dart and Flask Certificate"],
];

const KANBAN_META = [
  ["shipped", "KP_Column_Shipped", "rocket-outline", "KP_Desc_Shipped"],
  ["building", "KP_Column_Building", "construct-outline", "KP_Desc_Building"],
  ["planned", "KP_Column_Planned", "bulb-outline", "KP_Desc_Planned"],
] as const;

function SkillRating({ percent, label }: { percent: number; label: string }) {
  const rating = percent / 20;
  return (
    <div className="skill-rating" title={`${label}: ${rating.toFixed(1)} / 5`}>
      <span className="skill-rating__stars" role="img" aria-label={`${rating.toFixed(1)} / 5`}>
        {Array.from({ length: 5 }).map((_, index) => {
          const raw_fill = (rating - index) * 100;
          const fill = raw_fill > 100 ? 100 : raw_fill < 0 ? 0 : raw_fill;
          return (
            <span key={index} className="skill-star" style={{ "--fill": `${fill.toFixed(0)}%` } as React.CSSProperties}>
              <svg className="skill-star__outline" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
              </svg>
              <span className="skill-star__fill">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
              </span>
            </span>
          );
        })}
      </span>
      <span className="skill-rating__score" aria-hidden="true">
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

function SkillCards({ cards }: { cards: { title: string; skills: Skill[] }[] }) {
  return (
    <>
      {cards.map((card) => (
        <div key={card.title} className="skills-card">
          <h3>{card.title}</h3>
          {card.skills.map((skill) => (
            <div key={skill.name} className="skill">
              <span className="skill-icon-wrap">
                {skill.icon ? (
                  <Clickable
                    as="img"
                    src={skill.icon}
                    alt={skill.name}
                    className="skill-icon"
                    style={skill.opacity ? { opacity: skill.opacity } : undefined}
                    event="error"
                    code='this.style.display = "none"'
                  />
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    fill="currentColor"
                    className="skill-icon"
                    style={{ display: "inline-flex", alignItems: "center" }}
                  >
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
                  </svg>
                )}
                <span>{skill.name}</span>
              </span>
              <SkillRating percent={skill.percent} label={skill.name} />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function BuiltAppCard({ app, index, t }: { app: Record<string, any>; index: number; t: Translate }) {
  return (
    <article className="store-card" style={{ "--i": index } as React.CSSProperties}>
      <div className="store-card__head">
        <div className="store-card__icon">
          {app.icon_image_url ? (
            <img src={app.icon_image_url} alt={`${app.name} icon`} loading="lazy" decoding="async" />
          ) : (
            <ion-icon name={app.icon} aria-hidden="true" />
          )}
        </div>
        <div className="store-card__meta">
          <h5 className="store-card__name">{app.name}</h5>
          <span className={`store-card__platform store-card__platform--${String(app.platform).toLowerCase()}`}>
            <ion-icon
              name={app.platform === "Mobile" ? "phone-portrait-outline" : "desktop-outline"}
              aria-hidden="true"
            />
            {app.platform}
          </span>
          <span className="store-card__version">
            {app.version} • {t("Built_Apps_Free")}
          </span>
        </div>
      </div>
      <p className="store-card__desc">{app.short_description}</p>
      <div className="store-card__actions">
        <a href={`/apps/${app.slug}`} className="store-card__download store-card__view">
          <ion-icon name="eye-outline" aria-hidden="true" />
          {t("Apps_View_Details")}
        </a>
      </div>
    </article>
  );
}

function SkeletonPanel({ variant = "text" }: { variant?: "text" | "cards" | "certs" }) {
  if (variant === "cards") {
    return (
      <div className="skeleton-panel" aria-hidden="true">
        <div className="skeleton-line skeleton-line--title" style={{ width: "35%" }} />
        <div className="skeleton-cards-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton-card" />
          ))}
        </div>
      </div>
    );
  }
  if (variant === "certs") {
    return (
      <div className="skeleton-panel" aria-hidden="true">
        <div className="skeleton-line skeleton-line--title" />
        <div className="skeleton-line skeleton-line--subtitle" />
        <div className="skeleton-cert-grid">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="skeleton-cert" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="skeleton-panel" aria-hidden="true">
      <div className="skeleton-line skeleton-line--title" />
      <div className="skeleton-line skeleton-line--subtitle" />
      <div className="skeleton-line skeleton-line--text" />
      <div className="skeleton-line skeleton-line--text skeleton-line--short" />
      <div className="skeleton-line skeleton-line--text" />
      <div className="skeleton-line skeleton-line--text skeleton-line--medium" />
    </div>
  );
}

export default async function ProfilePage() {
  record_page_visit("/portfolio");
  const ctx = await get_page_context("/portfolio", "pages.portfolio");
  const t = ctx.t;
  const data = await get_profile_data(ctx.locale, t);

  const profile_name = t("profile_name");
  const profile_intro = t("profile_intro");
  const profile_age = t("profile_age");
  const profile_introvert = t("profile_introvert");
  const profile_job_raw = t("profile_job");
  const profile_job = ["", "profile_job"].includes(profile_job_raw.trim()) ? "" : profile_job_raw;
  const profile_goals_raw = t("profile_goals");
  const profile_goals = ["", "profile_goals"].includes(profile_goals_raw.trim())
    ? ""
    : profile_goals_raw;
  const profile_desc = [
    `${profile_intro} ${profile_age}`.trim(),
    profile_introvert.trim(),
    `${profile_job} ${profile_goals}`.trim(),
  ]
    .filter(Boolean)
    .join("<br>");

  const certification_gallery = CERTIFICATIONS.map(([image, title]) => ({
    image_url: `/static/images/${image}`,
    title,
  }));

  const profile_i18n = {
    sliderPrev: t("Slider_Prev"),
    sliderNext: t("Slider_Next"),
    sliderPreviousImageAria: t("Slider_Previous_Image"),
    sliderNextImageAria: t("Slider_Next_Image"),
    sliderNavigationLabel: t("Slider_Navigation_Label"),
    sliderGoToImage: t("Slider_Go_To_Image"),
    sliderDefaultLabel: t("Slider_Default_Label"),
  };

  return (
    <SitePage
      page_key="portfolio"
      pathname="/portfolio"
      site={ctx.site}
      locale={ctx.locale}
      t={t}
      seo={ctx.seo}
      extra_globals={{
        profileCertificationsGallery: certification_gallery,
        profileI18n: profile_i18n,
      }}
    >
      <section id="portfolio" className="project-intro">
        <div className="summary-hero">
          <div className="summary-hero__profile">
            <div className="summary-avatar">
              <span className="summary-avatar__ring" />
              <span className="summary-avatar__glow" />
              <Clickable
                as="img"
                src={PROFILE_IMAGE}
                alt="Profile Image"
                width={300}
                height={300}
                fetchPriority="high"
                decoding="async"
                data-original={PROFILE_IMAGE}
                data-gif={PROFILE_IMAGE_GIF}
                code={`openModal(${JSON.stringify(PROFILE_IMAGE)}, ${JSON.stringify(profile_name)}, ${JSON.stringify(profile_desc)}.replace("{age}", String(calculateAge() ?? "")), "imageModal", false, null, { storyFromCaption: true })`}
              />
              <span className="summary-badge">
                <span className="summary-badge__dot" />
                {t("Available_For_Work")}
              </span>
            </div>
            <div className="profile-name">
              <h1 className="first-name">
                Joshua
                <br />
                <span className="last-name">Algadipe</span>
              </h1>
              <div className="name-underline" />
            </div>
            <span className="summary-role">
              <ion-icon name="code-working-outline" aria-hidden="true" />
              {t("Software Engineer")}
            </span>
          </div>
          <div className="summary-hero__panel" id="project-details">
            <p className="summary-hero__lead">{t("Software_Expertise_Description")}</p>
            <div className="summary-stats">
              <div className="summary-stat">
                <span className="summary-stat__num">3+</span>
                <span className="summary-stat__label">{t("Years_Experience")}</span>
              </div>
              <div className="summary-stat">
                <span className="summary-stat__num">12+</span>
                <span className="summary-stat__label">{t("Projects_Shipped")}</span>
              </div>
              <div className="summary-stat">
                <span className="summary-stat__num">9</span>
                <span className="summary-stat__label">{t("Certifications")}</span>
              </div>
            </div>
            <div className="collapsible-content" id="collapsibleContent">
              <p>{t("Technology_Adaptability_Description")}</p>
              <p>{t("Experience_Share_Description")}</p>
            </div>
            <Clickable className="mobile-toggle" code="toggleContent()">
              <ion-icon name="chevron-down" />
            </Clickable>
          </div>
        </div>
      </section>

      <section id="about" className="lazy-reveal">
        <SkeletonPanel />
        <div className="lazy-content">
          <div className="section-eyebrow">
            <ion-icon name="person-outline" aria-hidden="true" />
            {t("About_Eyebrow")}
          </div>
          <div className="about-feature">
            <h2 className="about-feature__title">{t("About_Me")}</h2>
            <p className="about-feature__lead">{t("Highlights_Description")}</p>
            <ul className="feature-rows">
              {[
                ["01", "pink", "code-slash-outline", "Passionate_Software_Developer", ["Programming_Foundation_Description", "Solution_Creation_Description"]],
                ["02", "blue", "briefcase-outline", "Development_Experience", ["Development_Experience_Description", "User_Friendly_Applications_Description"]],
                ["03", "teal", "flag-outline", "Goal_Oriented", ["Leverage_Technology_Description", "Eager_to_Learn_Description"]],
              ].map(([index, color, icon, label, values]) => (
                <li key={String(index)} className={`feature-row feature-row--${color}`}>
                  <span className="feature-row__index">{index}</span>
                  <span className="feature-row__icon">
                    <ion-icon name={String(icon)} aria-hidden="true" />
                  </span>
                  <span className="feature-row__body">
                    <span className="feature-row__label">{t(String(label))}</span>
                    {(values as string[]).map((value) => (
                      <span key={value} className="feature-row__value">
                        {t(value)}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="resume" className="lazy-reveal">
        <SkeletonPanel />
        <div className="lazy-content">
          <div className="section-eyebrow">
            <ion-icon name="document-text-outline" aria-hidden="true" />
            {t("Resume_Eyebrow")}
          </div>
          <div className="resume-timeline">
            <h2 className="resume-timeline__title">{t("Resume")}</h2>
            <p className="resume-timeline__lead">{t("Professional_Highlights_Description")}</p>
            <ol className="timeline">
              {[
                ["blue", "shield-checkmark-outline", "TrustArc_Internship", ["API_Security_Description", "app_Frontend_Description"]],
                ["teal", "construct-outline", "Chronostep_Internship", ["Internal_Projects_Description", "Primary_Technologies_Description"]],
                ["purple", "ribbon-outline", "Chronostep_Employee", ["Job_Projects_Description"]],
                ["pink", "globe-outline", "Freelance_Engineer", ["Freelance_Engineer_Description"]],
              ].map(([color, icon, label, values]) => (
                <li key={String(label)} className={`timeline__item timeline__item--${color}`}>
                  <span className="timeline__dot" />
                  <span className="timeline__card">
                    <span className="timeline__icon">
                      <ion-icon name={String(icon)} aria-hidden="true" />
                    </span>
                    <span className="timeline__label">{t(String(label))}</span>
                    {(values as string[]).map((value) => (
                      <span key={value} className="timeline__value">
                        {t(value)}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            <p className="resume-download">
              <a>{t("Detailed_Resume_Description")}:</a>
              <a href={RESUME_PDF} target="_blank" className="cta-button" rel="noopener noreferrer">
                <ion-icon name="cloud-download-outline" className="cta-button__icon" aria-hidden="true" />
                <span>{t("Here_Link")}</span>
              </a>
            </p>
          </div>
        </div>
      </section>

      <section id="company-roadmap" className="career-roadmap-section">
        <div className="career-roadmap__header">
          <span className="career-roadmap__eyebrow">
            <ion-icon name="business-outline" aria-hidden="true" />
            {t("Career_Journey")}
          </span>
          <h2>{t("Company_Roadmap")}</h2>
          <p>{t("Career_Roadmap_Description")}</p>
        </div>

        <div className="career-roadmap__timeline" id="careerRoadmapTimeline">
          <div className="career-roadmap__rail" aria-hidden="true">
            <span className="career-roadmap__rail-progress" />
          </div>
          {data.company_roadmap_entries.length ? (
            data.company_roadmap_entries.map((entry, index) => (
              <article
                key={String(entry.id ?? index)}
                className="career-roadmap__item js-roadmap-item"
                data-roadmap-index={index}
                style={{ "--roadmap-accent": entry.accent_color || "#2962ff" } as React.CSSProperties}
              >
                <div className="career-roadmap__marker" aria-hidden="true">
                  <span className="career-roadmap__marker-dot" />
                  <span className="career-roadmap__marker-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="career-roadmap__card">
                  <div className="career-roadmap__card-head">
                    <div className="career-roadmap__titles">
                      <div className="career-roadmap__company">{entry.company_name}</div>
                      <h3>{entry.role_title}</h3>
                      <div className="career-roadmap__meta">
                        {entry.employment_type ? <span>{entry.employment_type}</span> : null}
                        {entry.period ? <span>{entry.period}</span> : null}
                        {entry.location ? <span>{entry.location}</span> : null}
                      </div>
                    </div>
                    {entry.cover_image_url ? (
                      <Clickable
                        type="button"
                        className="career-roadmap__cover"
                        code={`openModal(${JSON.stringify(entry.cover_image_url)}, ${JSON.stringify(`${entry.company_name} - ${entry.role_title}`)}, ${JSON.stringify(entry.definition || entry.summary || "")})`}
                        aria-label={t("Career_Roadmap_Cover_Image_Aria").replace(
                          "{company}",
                          entry.company_name,
                        )}
                      >
                        <img
                          src={entry.cover_image_url}
                          alt={`${entry.company_name} cover image`}
                          loading="lazy"
                          decoding="async"
                        />
                      </Clickable>
                    ) : null}
                  </div>

                  {entry.definition ? (
                    <div className="career-roadmap__definition">
                      <span className="career-roadmap__label">
                        {t("Career_Roadmap_Definition_Label")}
                      </span>
                      <p>{entry.definition}</p>
                    </div>
                  ) : null}

                  {entry.summary ? <p className="career-roadmap__summary">{entry.summary}</p> : null}

                  {entry.highlights?.length ? (
                    <ul className="career-roadmap__highlights">
                      {entry.highlights.map((highlight: string) => (
                        <li key={highlight}>{highlight}</li>
                      ))}
                    </ul>
                  ) : null}

                  {entry.activities_display?.length ? (
                    <div className="career-roadmap__activities">
                      <div className="career-roadmap__activities-title">
                        {t("Career_Roadmap_Activity_Snapshots")}
                      </div>
                      <div
                        className="career-roadmap__activity-grid"
                        data-mobile-slider
                        data-mobile-slider-label={t("Career_Roadmap_Activity_Snapshots")}
                        data-slider-desktop-per-view="4"
                      >
                        {entry.activities_display.map((activity: Record<string, any>, activity_index: number) => (
                          <Clickable
                            key={`${activity.image_url}-${activity_index}`}
                            type="button"
                            className="career-roadmap__activity-card"
                            code={`openImageGalleryModal(${JSON.stringify(entry.activities_display ?? [])}, ${activity_index})`}
                          >
                            <img
                              src={activity.image_url}
                              alt={activity.title || entry.company_name}
                              loading="lazy"
                              decoding="async"
                            />
                            <span className="career-roadmap__activity-overlay" />
                            <span className="career-roadmap__activity-copy">
                              {activity.title ? <strong>{activity.title}</strong> : null}
                              {activity.caption ? <small>{activity.caption}</small> : null}
                            </span>
                          </Clickable>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <div className="career-roadmap__empty">{t("Career_Roadmap_Empty")}</div>
          )}
        </div>
      </section>

      <section id="key-projects" className="lazy-reveal">
        <SkeletonPanel variant="cards" />
        <div className="lazy-content">
          <div className="key-projects-main">
            <h3>{t("Key_Projects")}</h3>
            <div className="key-projects-board">
              <div className="key-projects-kanban">
                {KANBAN_META.map(([column_key, column_title, icon_name, column_desc]) => {
                  const projects = data.key_project_columns[column_key] ?? [];
                  return (
                    <section key={column_key} className={`kanban-column kanban-column--${column_key}`}>
                      <div className="kanban-column__header">
                        <div>
                          <span className="kanban-column__eyebrow">
                            <ion-icon name={icon_name} />
                            {t(column_title)}
                          </span>
                          <p>{t(column_desc)}</p>
                        </div>
                        <span className="kanban-column__count">{projects.length}</span>
                      </div>
                      <div
                        className="kanban-column__cards"
                        data-mobile-slider
                        data-mobile-slider-label={t(column_title)}
                      >
                        {projects.length ? (
                          projects.map((project) => {
                            const gallery_items =
                              project.modal_gallery_items ?? project.modal_slides ?? [];
                            const start_index = project.modal_gallery_start_index ?? 0;
                            return (
                              <article key={String(project._id)} className="kanban-project-card">
                                <Clickable
                                  type="button"
                                  className="kanban-project-card__media"
                                  code={`openProjectSlidesModal(${JSON.stringify(gallery_items)}, ${start_index})`}
                                  aria-label={t("KP_Preview_Aria").replace(
                                    "{title}",
                                    project.display_title,
                                  )}
                                >
                                  {project.image_url ? (
                                    <img
                                      src={project.image_url}
                                      alt={project.display_title}
                                      loading="lazy"
                                      decoding="async"
                                    />
                                  ) : (
                                    <div className="kanban-project-card__placeholder">
                                      <ion-icon name="image-outline" />
                                    </div>
                                  )}
                                </Clickable>
                                <div className="kanban-project-card__body">
                                  <h4 title={project.display_title}>{project.display_title}</h4>
                                  {project.display_stack ? (
                                    <div className="kanban-project-card__stack">
                                      {project.display_stack}
                                    </div>
                                  ) : null}
                                  <p title={project.display_description}>
                                    {project.display_description}
                                  </p>
                                  <div className="kanban-project-card__actions">
                                    {project.demo_url ? (
                                      <a
                                        href={project.demo_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="kanban-action-link kanban-action-link--view"
                                      >
                                        <ion-icon name="open-outline" /> {t("KP_Action_Demo")}
                                      </a>
                                    ) : null}
                                    {project.repo_url ? (
                                      <a
                                        href={project.repo_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="kanban-action-link kanban-action-link--view"
                                      >
                                        <ion-icon name="logo-github" /> {t("KP_Action_Repo")}
                                      </a>
                                    ) : null}
                                    {!project.demo_url && !project.repo_url ? (
                                      <Clickable
                                        type="button"
                                        className="kanban-action-link kanban-action-link--ghost"
                                        code={`openProjectSlidesModal(${JSON.stringify(gallery_items)}, ${start_index})`}
                                      >
                                        <ion-icon name="expand-outline" /> {t("KP_Action_Preview")}
                                      </Clickable>
                                    ) : null}
                                  </div>
                                </div>
                              </article>
                            );
                          })
                        ) : (
                          <div className="kanban-project-card kanban-project-card--empty">
                            <div className="kanban-project-card__body">
                              <h4>{t("KP_Empty_Title")}</h4>
                              <p>{t("KP_Empty_Description")}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            <section id="built-apps" className="built-apps">
              <div className="built-apps__header">
                <span className="built-apps__eyebrow">
                  <ion-icon name="grid-outline" aria-hidden="true" />
                  {t("Built_Apps_Eyebrow")}
                </span>
                <h4>{t("Built_Apps_Heading")}</h4>
                <p>{t("Built_Apps_Description")}</p>
              </div>
              <div className="built-apps__grid">
                {data.built_apps.slice(0, 10).map((app, index) => (
                  <BuiltAppCard key={String(app.slug ?? index)} app={app} index={index} t={t} />
                ))}
              </div>
              {data.built_apps.length > 10 ? (
                <>
                  <div className="built-apps__extra" id="builtAppsExtra" hidden>
                    <div className="built-apps__grid">
                      {data.built_apps.slice(10).map((app, index) => (
                        <BuiltAppCard key={String(app.slug ?? index)} app={app} index={index} t={t} />
                      ))}
                    </div>
                  </div>
                  <div className="built-apps__more">
                    <button type="button" className="built-apps__show-more" id="builtAppsShowMore">
                      <ion-icon name="chevron-down-outline" aria-hidden="true" />
                      {t("Built_Apps_Show_More")}
                    </button>
                  </div>
                </>
              ) : null}
            </section>

            <section id="skills">
              <div className="skills-tabs">
                <button className="tab" data-target="technical">
                  {t("Technical Skills")}
                </button>
                <button className="tab active" data-target="frameworks">
                  {t("Frameworks")}
                </button>
                <button className="tab" data-target="tools">
                  {t("Tools & Others")}
                </button>
              </div>

              <div className="skills-container hidden" id="technical">
                <SkillCards cards={TECHNICAL_CARDS} />
              </div>
              <div className="skills-container active" id="frameworks">
                <SkillCards cards={FRAMEWORK_CARDS} />
              </div>
              <div className="skills-container hidden" id="tools">
                <SkillCards cards={TOOL_CARDS} />
              </div>
            </section>
          </div>
        </div>
      </section>

      <section id="certifications" className="lazy-reveal">
        <SkeletonPanel variant="certs" />
        <div className="lazy-content">
          <h2>{t("Certifications")}</h2>
          <p>{t("Certifications_Description")}</p>
          <div className="cert-headline">
            <span className="cert-headline__num" data-count={certification_gallery.length}>
              {certification_gallery.length}
            </span>
            <span className="cert-headline__label">{t("Certifications")}</span>
          </div>
          <div
            className="cert-polaroid"
            data-mobile-slider
            data-mobile-slider-label={t("Certifications")}
          >
            {certification_gallery.map((cert, index) => (
              <Clickable
                as="div"
                key={cert.image_url}
                className="cert-polaroid__card"
                code={`openImageGalleryModal(window.profileCertificationsGallery ?? [], ${index})`}
              >
                <div className="cert-polaroid__img">
                  <img src={cert.image_url} alt={cert.title} loading="lazy" decoding="async" />
                </div>
                <span className="cert-polaroid__caption">{cert.title}</span>
              </Clickable>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="lazy-reveal">
        <SkeletonPanel />
        <div className="lazy-content">
          <div className="section-eyebrow">
            <ion-icon name="mail-outline" aria-hidden="true" />
            {t("Contact_Eyebrow")}
          </div>
          <div className="contact-layout">
            <div className="contact-intro">
              <h2>{t("Contact_Me")}</h2>
              <p>{t("Contact_Description")}</p>
              <div className="contact-socials">
                <a className="contact-social" href="tel:+639319127640" aria-label={t("Phone Number")}>
                  <ion-icon name="call-outline" aria-hidden="true" />
                </a>
                <a
                  className="contact-social"
                  href="mailto:algadipej962@gmail.com"
                  aria-label={t("Email")}
                >
                  <ion-icon name="mail-outline" aria-hidden="true" />
                </a>
                <a
                  className="contact-social"
                  href="https://www.facebook.com/profile.php?id=100017724583212"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("Facebook")}
                >
                  <ion-icon name="logo-facebook" aria-hidden="true" />
                </a>
                <a
                  className="contact-social"
                  href="https://www.linkedin.com/in/joshua-algadipe-53933924b/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("LinkedIn")}
                >
                  <ion-icon name="logo-linkedin" aria-hidden="true" />
                </a>
                <a
                  className="contact-social"
                  href="https://github.com/JPA-Elite"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("GitHub")}
                >
                  <ion-icon name="logo-github" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="contact-cards">
              <a className="contact-card" href="tel:+639319127640">
                <span className="contact-card__icon contact-card__icon--phone">
                  <ion-icon name="call-outline" aria-hidden="true" />
                </span>
                <span className="contact-card__body">
                  <span className="contact-card__label">{t("Phone Number")}</span>
                  <span className="contact-card__value">0931 912 7640</span>
                </span>
              </a>

              <div className="contact-card contact-card--email">
                <span className="contact-card__icon contact-card__icon--mail">
                  <ion-icon name="mail-outline" aria-hidden="true" />
                </span>
                <span className="contact-card__body">
                  <span className="contact-card__label">{t("Email")}</span>
                  <span className="contact-card__value">algadipej962@gmail.com</span>
                </span>
                <button
                  type="button"
                  className="contact-card__copy"
                  id="contactCopyEmailBtn"
                  data-email="algadipej962@gmail.com"
                  data-copied-message={t("Contact_Email_Copied")}
                  data-copied-label={t("Contact_Copied_Label")}
                  aria-label={t("Contact_Copy_Email")}
                >
                  <ion-icon name="copy-outline" aria-hidden="true" />
                </button>
              </div>

              <a
                className="contact-card"
                href="https://www.facebook.com/profile.php?id=100017724583212"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="contact-card__icon contact-card__icon--facebook">
                  <ion-icon name="logo-facebook" aria-hidden="true" />
                </span>
                <span className="contact-card__body">
                  <span className="contact-card__label">{t("Facebook")}</span>
                  <span className="contact-card__value">Joshua Algadipe</span>
                </span>
              </a>

              <a
                className="contact-card"
                href="https://www.linkedin.com/in/joshua-algadipe-53933924b/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="contact-card__icon contact-card__icon--linkedin">
                  <ion-icon name="logo-linkedin" aria-hidden="true" />
                </span>
                <span className="contact-card__body">
                  <span className="contact-card__label">{t("LinkedIn")}</span>
                  <span className="contact-card__value">in/joshua-algadipe</span>
                </span>
              </a>

              <a
                className="contact-card"
                href="https://github.com/JPA-Elite"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="contact-card__icon contact-card__icon--github">
                  <ion-icon name="logo-github" aria-hidden="true" />
                </span>
                <span className="contact-card__body">
                  <span className="contact-card__label">{t("GitHub")}</span>
                  <span className="contact-card__value">JPA-Elite</span>
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  );
}

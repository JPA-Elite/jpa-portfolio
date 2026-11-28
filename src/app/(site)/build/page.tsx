import Script from "next/script";
import { SitePage } from "@/components/site/SitePage";
import { get_page_context } from "@/lib/page-context";

const SERVICES = [
  ["Website Development", "globe-outline", "Custom websites, landing pages, portfolios, and business sites."],
  ["Web Applications", "code-slash-outline", "SaaS platforms, dashboards, admin panels, and custom web tools."],
  ["Mobile Apps", "phone-portrait-outline", "Cross-platform mobile apps built with React Native or Flutter."],
  ["API & Backend", "server-outline", "REST/GraphQL APIs, third-party integrations, and microservices."],
  ["UI/UX Design", "color-palette-outline", "Wireframes, prototypes, design systems, and responsive layouts."],
  ["E-commerce", "cart-outline", "Online stores, payment gateways, product management, and carts."],
  ["Website Redesign", "refresh-outline", "Modernize existing sites, performance optimization, and SEO."],
  ["Consultation", "chatbubbles-outline", "Architecture review, tech stack advice, code audit, and planning."],
  ["Others", "ellipsis-horizontal-outline", "Something else? Tell me about your project in the message."],
] as const;

function DateTimePicker({
  id,
  name,
  label,
  icon,
  type,
  placeholder,
}: {
  id: string;
  name: string;
  label: string;
  icon: string;
  type: "date" | "time";
  placeholder: string;
}) {
  return (
    <div className="dtp-field" data-type={type}>
      <label className="dtp-label" htmlFor={id}>
        <ion-icon name={icon} />
        {label} <span className="required-star">*</span>
      </label>
      <div className="dtp-input-wrap">
        <input
          type="text"
          id={id}
          className="dtp-input"
          readOnly
          placeholder={placeholder}
          required
          autoComplete="off"
        />
        <input type="hidden" name={name} className="dtp-hidden" />
        <ion-icon
          className="dtp-icon"
          name={type === "date" ? "calendar-outline" : "time-outline"}
        />
      </div>
      <div className="dtp-dropdown" />
    </div>
  );
}

export default async function BuildPage() {
  const ctx = await get_page_context("/build", "pages.booking");
  const hcaptcha_enabled = !["false", "0", "no", "off"].includes(
    (process.env.HCAPTCHA_ENABLED ?? "true").toLowerCase(),
  );
  const hcaptcha_site_key = process.env.HCAPTCHA_SITE_KEY ?? "";

  return (
    <SitePage
      page_key="build"
      pathname="/build"
      site={ctx.site}
      locale={ctx.locale}
      t={ctx.t}
      seo={ctx.seo}
      extra_globals={{ hcaptchaEnabled: hcaptcha_enabled }}
    >
      {hcaptcha_enabled ? <Script src="https://hcaptcha.com/1/api.js" strategy="afterInteractive" /> : null}
      <section id="booking">
        <div className="booking-header">
          <div className="booking-icon">
            <ion-icon name="book-outline" />
          </div>
          <h2>{ctx.t("Build a Session")}</h2>
          <p>{ctx.t("Schedule your appointment below.")}</p>
        </div>

        <div className="booking-services">
          <h3 className="booking-services-title">{ctx.t("What service do you need?")}</h3>
          <div className="booking-services-grid">
            {SERVICES.map(([service, icon, description]) => (
              <button key={service} type="button" className="service-card" data-service={service}>
                <ion-icon name={icon} />
                <span className="service-card-title">{ctx.t(service)}</span>
                <span className="service-card-desc">{ctx.t(description)}</span>
              </button>
            ))}
          </div>
          <input type="hidden" id="serviceInput" name="service" defaultValue="" />
        </div>

        <div className="booking-form-wrapper">
          <form
            id="bookingForm"
            className="booking-form"
            data-sending-label={ctx.t("Sending...")}
            data-submit-label={ctx.t("Submit Build")}
            data-invalid-email={ctx.t("Invalid email format")}
            data-retry-in={ctx.t("Retry in")}
            data-generic-error={ctx.t("An error occurred. Please try again.")}
            data-network-error={ctx.t("Network error. Please check your connection and try again.")}
          >
            <div className="form-group">
              <label htmlFor="name">
                {ctx.t("Full Name")} <span className="required-star">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                maxLength={50}
                required
                placeholder={ctx.t("Your full name")}
              />
              <span className="field-counter">
                <span id="nameCount">0</span>/50
              </span>
            </div>
            <div className="form-group">
              <label htmlFor="email">
                {ctx.t("Email Address")} <span className="required-star">*</span>
              </label>
              <input type="email" id="email" name="email" required placeholder={ctx.t("your@email.com")} />
              <span className="field-msg" id="emailMsg" />
            </div>
            <div className="form-group">
              <DateTimePicker
                id="date"
                name="date"
                label={ctx.t("Preferred Date")}
                icon="calendar-outline"
                type="date"
                placeholder={ctx.t("Select a date")}
              />
            </div>
            <div className="form-group">
              <DateTimePicker
                id="time"
                name="time"
                label={ctx.t("Preferred Time")}
                icon="time-outline"
                type="time"
                placeholder={ctx.t("Select a time")}
              />
            </div>
            <div className="form-group">
              <label htmlFor="message">
                {ctx.t("Message")} <span className="required-star">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                maxLength={500}
                rows={4}
                placeholder={ctx.t("Tell me about your project or request...")}
              />
              <span className="field-counter">
                <span id="messageCount">0</span>/500
              </span>
            </div>
            {hcaptcha_enabled ? (
              <div className="form-group">
                <div className="captcha-wrapper">
                  <div className="h-captcha" data-sitekey={hcaptcha_site_key} suppressHydrationWarning />
                </div>
              </div>
            ) : null}
            <div id="bookingStatus" className="booking-status" />
            <button type="submit" className="booking-submit" id="submitBtn" disabled>
              <ion-icon name="paper-plane-outline" id="submitIcon" />
              <span id="submitText">{ctx.t("Submit Build")}</span>
            </button>
          </form>
        </div>
      </section>
    </SitePage>
  );
}

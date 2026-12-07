import Script from "next/script";
import { SitePage } from "@/components/site/SitePage";
import { BookingForm } from "@/components/site/BookingForm";
import type { BookingLabels, BookingServiceOption } from "@/components/site/BookingForm";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";

export async function generateMetadata() {
  const ctx = await get_page_context("/build", "pages.booking");
  return seo_metadata(ctx.seo);
}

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

export default async function BuildPage() {
  const ctx = await get_page_context("/build", "pages.booking");
  const hcaptcha_enabled = !["false", "0", "no", "off"].includes(
    (process.env.HCAPTCHA_ENABLED ?? "true").toLowerCase(),
  );
  const hcaptcha_site_key = process.env.HCAPTCHA_SITE_KEY ?? "";

  const labels: BookingLabels = {
    title: ctx.t("Build a Session"),
    subtitle: ctx.t("Schedule your appointment below."),
    servicesTitle: ctx.t("What service do you need?"),
    sending: ctx.t("Sending..."),
    submit: ctx.t("Submit Build"),
    invalidEmail: ctx.t("Invalid email format"),
    retryIn: ctx.t("Retry in"),
    genericError: ctx.t("An error occurred. Please try again."),
    networkError: ctx.t("Network error. Please check your connection and try again."),
    fullName: ctx.t("Full Name"),
    fullNamePlaceholder: ctx.t("Your full name"),
    emailAddress: ctx.t("Email Address"),
    emailPlaceholder: ctx.t("your@email.com"),
    preferredDate: ctx.t("Preferred Date"),
    selectDate: ctx.t("Select a date"),
    preferredTime: ctx.t("Preferred Time"),
    selectTime: ctx.t("Select a time"),
    message: ctx.t("Message"),
    messagePlaceholder: ctx.t("Tell me about your project or request..."),
  };

  const services: BookingServiceOption[] = SERVICES.map(([value, icon, description]) => ({
    value,
    icon,
    title: ctx.t(value),
    description: ctx.t(description),
  }));

  return (
    <SitePage
      page_key="build"
      pathname="/build"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
      extra_globals={{ hcaptchaEnabled: hcaptcha_enabled }}
    >
      {hcaptcha_enabled ? <Script src="https://hcaptcha.com/1/api.js" strategy="afterInteractive" /> : null}
      <BookingForm
        labels={labels}
        services={services}
        hcaptchaEnabled={hcaptcha_enabled}
        hcaptchaSiteKey={hcaptcha_site_key}
      />
    </SitePage>
  );
}

import { SitePage } from "@/components/site/SitePage";
import { SITE_AUTHOR } from "@/constants/site";
import { get_page_context } from "@/lib/page-context";

export default async function NotFound() {
  const ctx = await get_page_context("/404", "", {
    title: `Page Not Found — ${SITE_AUTHOR}`,
    description: "The page you are looking for could not be found.",
    robots: "noindex,nofollow",
    canonical: "",
  });

  return (
    <SitePage
      page_key="basic"
      pathname="/404"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
    >
      <section id="not-found">
        <h2>404 - Page Not Found</h2>
        <p>Sorry, the page you are looking for does not exist.</p>
        <br />
        <a href="/portfolio" className="cta-button">
          Go Back to Profile
        </a>
      </section>
    </SitePage>
  );
}

import { SeoJsonLd } from "@/components/site/SeoJsonLd";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { record_page_visit } from "@/lib/visit-tracking";

export async function generateMetadata() {
  const ctx = await get_page_context("/add_portfolio_form", "pages.add_portfolio_form");
  return seo_metadata(ctx.seo);
}

export default async function AddPortfolioFormPage() {
  record_page_visit("/add_portfolio_form");
  const ctx = await get_page_context("/add_portfolio_form", "pages.add_portfolio_form");

  return (
    <>
      <SeoJsonLd seo={ctx.seo} />
      <h1>Add Portfolio Entry</h1>
      <form action="/api/add_portfolio" method="POST">
        <label htmlFor="id">ID:</label>
        <input type="text" id="id" name="id" />
        <br />
        <br />

        <label htmlFor="name">Name:</label>
        <input type="text" id="name" name="name" />
        <br />
        <br />

        <label htmlFor="email">Email:</label>
        <input type="email" id="email" name="email" />
        <br />
        <br />

        <button type="submit">Submit</button>
      </form>
    </>
  );
}

type Translate = (msgid: string) => string;

export function Pagination({
  base_url,
  current_page,
  total_pages,
  search_query,
  tags_query,
  t,
}: {
  base_url: string;
  current_page: number;
  total_pages: number;
  search_query: string;
  tags_query: string;
  t: Translate;
}) {
  const build_href = (page: number) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    if (search_query) {
      params.set("search", search_query);
    }
    if (tags_query) {
      params.set("tags", tags_query);
    }
    return `${base_url}?${params.toString()}`;
  };

  return (
    <div className="pagination">
      {current_page > 1 ? (
        <a className="pagination-next-btn" href={build_href(current_page - 1)}>
          {t("pagination_previous")}
        </a>
      ) : null}

      {total_pages > 0 ? (
        <span className="pagination-count">
          {t("pagination_page")} {current_page} {t("pagination_of")} {total_pages}
        </span>
      ) : (
        <span className="pagination-count">{t("not_found_page")}</span>
      )}

      {current_page < total_pages ? (
        <a className="pagination-prev-btn" href={build_href(current_page + 1)}>
          {t("pagination_next")}
        </a>
      ) : null}
    </div>
  );
}

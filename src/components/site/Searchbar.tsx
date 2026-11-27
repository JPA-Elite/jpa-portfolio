type Translate = (msgid: string) => string;

export function Searchbar({
  base_url,
  random_tags,
  t,
}: {
  base_url: string;
  random_tags: string[];
  t: Translate;
}) {
  return (
    <form action={base_url} method="GET">
      <div className="search-container">
        <div id="selected-tags-container" className="selected-tags-container" />
        <input type="hidden" name="tags" id="tags-input" />
        <div>
          <div className="search-bar">
            <input
              type="text"
              name="search"
              placeholder={t("search_placeholder")}
              className="search-input"
              id="search-input"
              autoComplete="off"
            />
            <button type="submit" className="search-next">
              {t("pagination_next")}
              <span>&rarr;</span>
            </button>
          </div>
          <div className="tags-modal" id="tags-modal">
            <div className="tags-modal-content">
              <div className="tags">
                {random_tags.map((tag) => (
                  <button key={tag} type="button" className="tag-button">
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

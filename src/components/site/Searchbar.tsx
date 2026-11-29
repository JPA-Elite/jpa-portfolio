"use client";

import { useEffect, useRef, useState } from "react";
import { createTranslator } from "@/core/getText";

const MAX_VISIBLE_TAGS = 4;

export function Searchbar({
  base_url,
  random_tags,
  locale,
}: {
  base_url: string;
  random_tags: string[];
  locale: string;
}) {
  const t = createTranslator(locale);
  const containerRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [tags_open, set_tags_open] = useState(false);
  const [selected_tags, set_selected_tags] = useState<string[]>([]);

  useEffect(() => {
    if (!random_tags.length) return;
    const on_pointer_down = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        set_tags_open(false);
      }
    };
    document.addEventListener("mousedown", on_pointer_down);
    return () => document.removeEventListener("mousedown", on_pointer_down);
  }, [random_tags.length]);

  const toggle_tag = (tag: string) => {
    set_selected_tags((current) =>
      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]
    );
  };

  const visible_tags = selected_tags.slice(0, MAX_VISIBLE_TAGS);
  const hidden_count = selected_tags.length - MAX_VISIBLE_TAGS;

  return (
    <form action={base_url} method="GET">
      <div className="search-container" ref={containerRef}>
        <div id="selected-tags-container" className="selected-tags-container">
          {visible_tags.map((tag) => (
            <div key={tag} className="selected-tag">
              #{tag}{" "}
              <span role="button" tabIndex={0} onClick={() => toggle_tag(tag)}>
                &times;
              </span>
            </div>
          ))}
          {hidden_count > 0 ? (
            <div className="selected-tag more-tag">+{hidden_count} more</div>
          ) : null}
        </div>
        <input
          type="hidden"
          name="tags"
          id="tags-input"
          value={selected_tags.join(".")}
          readOnly
        />
        <div>
          <div className="search-bar">
            <input
              type="text"
              name="search"
              placeholder={t("search_placeholder")}
              className="search-input"
              id="search-input"
              autoComplete="off"
              onFocus={() => {
                if (random_tags.length) set_tags_open(true);
              }}
            />
            <button type="submit" className="search-next">
              {t("pagination_next")}
              <span>&rarr;</span>
            </button>
          </div>
          <div
            ref={modalRef}
            className="tags-modal"
            id="tags-modal"
            style={{ display: tags_open ? "flex" : "none" }}
          >
            <div className="tags-modal-content">
              <div className="tags">
                {random_tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={
                      selected_tags.includes(tag) ? "tag-button active" : "tag-button"
                    }
                    onClick={() => toggle_tag(tag)}
                  >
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

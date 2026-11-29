"use client";

import { Children, cloneElement, isValidElement, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";

type ToastOptions = { type?: string; title?: string };
type ToastFn = (message: string, options?: ToastOptions) => void;

function show_toast(message: string, options?: ToastOptions): void {
  const fn = (window as unknown as { showToast?: ToastFn }).showToast;
  if (typeof fn === "function") {
    fn(message, options);
  }
}

function copy_text_fallback(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "absolute";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

export function ProfileCollapsible({ children }: { children: ReactNode }) {
  const [open, set_open] = useState(false);
  return (
    <>
      <div className={open ? "collapsible-content show" : "collapsible-content"}>{children}</div>
      <button
        type="button"
        className="mobile-toggle"
        aria-expanded={open}
        onClick={() => set_open((current) => !current)}
      >
        <ion-icon name="chevron-down" style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }} />
      </button>
    </>
  );
}

export type SkillTab = { key: string; label: string; content: ReactNode };

export function SkillsTabs({ tabs }: { tabs: SkillTab[] }) {
  const [active, set_active] = useState(tabs[1]?.key ?? tabs[0]?.key ?? "");

  return (
    <>
      <div className="skills-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={tab.key === active ? "tab active" : "tab"}
            onClick={() => set_active(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => {
        const is_active = tab.key === active;
        return (
          <div
            key={tab.key}
            id={tab.key}
            className={
              is_active ? "skills-container active" : "skills-container hidden"
            }
          >
            {tab.content}
          </div>
        );
      })}
    </>
  );
}

function with_slide_class(child: ReactNode, class_name: string): ReactNode {
  if (!isValidElement(child)) {
    return child;
  }
  const element = child as ReactElement<{ className?: string }>;
  const existing = element.props.className;
  return cloneElement(element, {
    className: existing ? `${existing} ${class_name}` : class_name,
  });
}

export function MobileImageSlider({
  children,
  track_class_name,
  label,
  desktop_per_view = 1,
  mobile_per_view = 1,
  labels,
}: {
  children: ReactNode;
  track_class_name: string;
  label: string;
  desktop_per_view?: number;
  mobile_per_view?: number;
  labels: {
    prev: string;
    next: string;
    previousAria: string;
    nextAria: string;
    navigationLabel: string;
    goToImage: string;
    defaultLabel: string;
  };
}) {
  const track_ref = useRef<HTMLDivElement>(null);
  const slides = Children.toArray(children);
  const slide_count = slides.length;
  const [per_view, set_per_view] = useState(desktop_per_view);
  const [active_page, set_active_page] = useState(0);
  const ticking = useRef(false);

  const page_count = Math.max(1, Math.ceil(slide_count / per_view));
  const show_navigation = page_count > 1;

  const resolve_per_view = useCallback(() => {
    const mobile = window.matchMedia("(max-width: 768px)").matches;
    const value = mobile ? mobile_per_view : desktop_per_view;
    return Math.max(1, value || 1);
  }, [desktop_per_view, mobile_per_view]);

  const slide_left = useCallback((index: number) => {
    const track = track_ref.current;
    if (!track) {
      return 0;
    }
    const slide = track.children[index] as HTMLElement | undefined;
    if (!slide) {
      return 0;
    }
    return Math.max(0, slide.offsetLeft - track.offsetLeft);
  }, []);

  const find_closest_index = useCallback(() => {
    const track = track_ref.current;
    if (!track) {
      return 0;
    }
    let closest = 0;
    let closest_distance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((node, index) => {
      const slide = node as HTMLElement;
      const distance = Math.abs(track.scrollLeft - (slide.offsetLeft - track.offsetLeft));
      if (distance < closest_distance) {
        closest_distance = distance;
        closest = index;
      }
    });
    return closest;
  }, []);

  const sync_from_scroll = useCallback(() => {
    const view = resolve_per_view();
    const pages = Math.max(1, Math.ceil(slide_count / view));
    const index = find_closest_index();
    set_per_view(view);
    set_active_page(Math.max(0, Math.min(pages - 1, Math.floor(index / view))));
  }, [find_closest_index, resolve_per_view, slide_count]);

  const scroll_to_page = useCallback(
    (page: number, behavior: ScrollBehavior = "smooth") => {
      const track = track_ref.current;
      const view = resolve_per_view();
      const pages = Math.max(1, Math.ceil(slide_count / view));
      const next_page = Math.max(0, Math.min(pages - 1, page));
      const next_index = Math.max(0, Math.min(slide_count - 1, next_page * view));
      if (track) {
        track.scrollTo({ left: slide_left(next_index), behavior });
      }
      set_per_view(view);
      set_active_page(next_page);
    },
    [resolve_per_view, slide_count, slide_left],
  );

  useEffect(() => {
    set_per_view(resolve_per_view());
  }, [resolve_per_view]);

  useEffect(() => {
    const on_resize = () => {
      const view = resolve_per_view();
      const track = track_ref.current;
      if (track) {
        const index = Math.max(0, Math.min(slide_count - 1, active_page * view));
        track.scrollTo({ left: slide_left(index), behavior: "auto" });
      }
      set_per_view(view);
    };
    window.addEventListener("resize", on_resize, { passive: true });
    return () => window.removeEventListener("resize", on_resize);
  }, [active_page, resolve_per_view, slide_count, slide_left]);

  const on_scroll = useCallback(() => {
    if (ticking.current) {
      return;
    }
    ticking.current = true;
    window.requestAnimationFrame(() => {
      sync_from_scroll();
      ticking.current = false;
    });
  }, [sync_from_scroll]);

  const track_class = `mobile-image-slider__track ${track_class_name}`;
  const navigation_label = labels.navigationLabel
    .replaceAll("{label}", label || labels.defaultLabel)
    .replaceAll("%(label)s", label || labels.defaultLabel);

  if (slide_count < 2) {
    return (
      <div
        ref={track_ref}
        className={track_class}
        data-mobile-slider=""
        style={{ "--mobile-image-slider-slides-per-view": String(per_view) } as CSSProperties}
      >
        {slides.map((slide, index) => (
          <SlideWrapper key={index}>{slide}</SlideWrapper>
        ))}
      </div>
    );
  }

  return (
    <div className="mobile-image-slider">
      <div
        ref={track_ref}
        className={track_class}
        data-mobile-slider=""
        style={{ "--mobile-image-slider-slides-per-view": String(per_view) } as CSSProperties}
        onScroll={on_scroll}
      >
        {slides.map((slide, index) => (
          <SlideWrapper key={index}>{slide}</SlideWrapper>
        ))}
      </div>
      <div className="mobile-image-slider__controls" hidden={!show_navigation}>
        <button
          type="button"
          className="mobile-image-slider__btn"
          aria-label={labels.previousAria}
          disabled={active_page === 0}
          onClick={() => scroll_to_page(active_page - 1)}
        >
          {labels.prev}
        </button>
        <div className="mobile-image-slider__counter" aria-live="polite">
          {active_page + 1} / {page_count}
        </div>
        <button
          type="button"
          className="mobile-image-slider__btn"
          aria-label={labels.nextAria}
          disabled={active_page >= page_count - 1}
          onClick={() => scroll_to_page(active_page + 1)}
        >
          {labels.next}
        </button>
      </div>
      <div
        className="mobile-image-slider__dots"
        role="tablist"
        aria-label={navigation_label}
        hidden={!show_navigation}
      >
        {Array.from({ length: page_count }, (_, index) => {
          const is_active = index === active_page;
          return (
            <button
              key={index}
              type="button"
              className={is_active ? "mobile-image-slider__dot is-active" : "mobile-image-slider__dot"}
              role="tab"
              aria-label={labels.goToImage
                .replaceAll("{index}", String(index + 1))
                .replaceAll("%(index)s", String(index + 1))}
              aria-selected={is_active}
              tabIndex={is_active ? 0 : -1}
              onClick={() => scroll_to_page(index)}
            />
          );
        })}
      </div>
    </div>
  );
}

function SlideWrapper({ children }: { children: ReactNode }) {
  return <>{with_slide_class(children, "mobile-image-slider__slide")}</>;
}

export function ContactCopyButton({
  email,
  copied_message,
  copied_label,
  copy_label,
}: {
  email: string;
  copied_message: string;
  copied_label: string;
  copy_label: string;
}) {
  const [copied, set_copied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => set_copied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(async () => {
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
        success = true;
      }
    } catch {
      success = false;
    }
    if (!success) {
      success = copy_text_fallback(email);
    }
    if (success) {
      show_toast(copied_message, { type: "success" });
      set_copied(true);
      return;
    }
    show_toast(email, { type: "info", title: "Email" });
  }, [copied_message, email]);

  return (
    <button
      type="button"
      className={copied ? "contact-card__copy is-copied" : "contact-card__copy"}
      aria-label={copied ? copied_label : copy_label}
      onClick={() => {
        void copy();
      }}
    >
      <ion-icon name={copied ? "checkmark-outline" : "copy-outline"} aria-hidden="true" />
    </button>
  );
}

export function BuiltAppsMore({ children, label }: { children: ReactNode; label: string }) {
  const extra_ref = useRef<HTMLDivElement>(null);
  const [open, set_open] = useState(false);

  const reveal = () => {
    set_open(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        extra_ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });
  };

  return (
    <>
      <div
        ref={extra_ref}
        className={open ? "built-apps__extra is-open" : "built-apps__extra"}
        hidden={!open}
      >
        <div className="built-apps__grid">{children}</div>
      </div>
      <div className="built-apps__more">
        <button
          type="button"
          className={open ? "built-apps__show-more is-hidden" : "built-apps__show-more"}
          onClick={reveal}
        >
          <ion-icon name="chevron-down-outline" aria-hidden="true" />
          {label}
        </button>
      </div>
    </>
  );
}

export function BuiltAppsHashScroll() {
  const anchor_ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (window.location.hash !== "#built-apps") {
      return;
    }
    const anchor = anchor_ref.current;
    if (!anchor) {
      return;
    }
    let target: HTMLElement | null = anchor.parentElement;
    while (target && target.id !== "built-apps") {
      target = target.parentElement;
    }
    if (!target) {
      return;
    }
    let node: HTMLElement | null = target.parentElement;
    while (node) {
      if (node.classList.contains("lazy-reveal")) {
        node.classList.add("is-revealed");
      }
      node = node.parentElement;
    }
    const scroll_to_apps = () => {
      window.requestAnimationFrame(() => {
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };
    const schedule_scroll = () => {
      setTimeout(scroll_to_apps, 150);
      setTimeout(scroll_to_apps, 600);
    };
    if (document.readyState === "complete") {
      schedule_scroll();
    } else {
      window.addEventListener("load", schedule_scroll);
    }
    return () => window.removeEventListener("load", schedule_scroll);
  }, []);

  return <span ref={anchor_ref} hidden />;
}

"use client";

import { useEffect } from "react";

export type PageScriptSource = {
  src: string;
  module?: boolean;
};

const loaded_targets = new WeakSet<Element>();

export function DeferredScripts({
  page_key,
  sources,
}: {
  page_key: string;
  sources: PageScriptSource[];
}) {
  useEffect(() => {
    const page_root = document.getElementById("adminPageRoot");
    const target: Element = page_root ?? document.body;
    if (loaded_targets.has(target)) {
      return;
    }
    loaded_targets.add(target);

    const pending: Promise<void>[] = [];
    for (const entry of sources) {
      const script = document.createElement("script");
      script.src = `/static/${entry.src}`;
      if (entry.module) {
        script.type = "module";
      } else {
        script.async = false;
      }
      pending.push(
        new Promise<void>((resolve) => {
          script.addEventListener("load", () => resolve(), { once: true });
          script.addEventListener("error", () => resolve(), { once: true });
        }),
      );
      document.body.appendChild(script);
    }

    void Promise.all(pending).then(() => {
      target.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
      window.dispatchEvent(new Event("load"));
    });
  }, [page_key, sources]);

  return null;
}

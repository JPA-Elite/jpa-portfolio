"use client";

import { useEffect } from "react";

export type PageScriptSource = {
  src: string;
  module?: boolean;
};

export function DeferredScripts({
  page_key,
  sources,
}: {
  page_key: string;
  sources: PageScriptSource[];
}) {
  useEffect(() => {
    const flag = `__page_scripts_loaded_${page_key}`;
    const scope = window as unknown as Record<string, unknown>;
    if (scope[flag]) {
      return;
    }
    scope[flag] = true;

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
      document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
      window.dispatchEvent(new Event("load"));
    });
  }, [page_key, sources]);

  return null;
}

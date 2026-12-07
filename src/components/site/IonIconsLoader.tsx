"use client";

import { useEffect } from "react";

const IONICONS_BASE = "https://unpkg.com/ionicons@5.5.2/dist/ionicons";
const ESM_SRC = `${IONICONS_BASE}/ionicons.esm.js`;
const NOMODULE_SRC = `${IONICONS_BASE}/ionicons.js`;

let icons_loading = false;

function load_icons(): void {
  if (icons_loading) return;
  icons_loading = true;
  const supports_modules = "noModule" in HTMLScriptElement.prototype;
  const script = document.createElement("script");
  script.async = true;
  if (supports_modules) {
    script.type = "module";
    script.src = ESM_SRC;
  } else {
    script.src = NOMODULE_SRC;
  }
  document.head.appendChild(script);
}

export function IonIconsLoader() {
  useEffect(() => {
    load_icons();
  }, []);
  return null;
}

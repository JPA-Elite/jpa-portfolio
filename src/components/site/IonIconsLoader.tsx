"use client";

import { useEffect } from "react";

const ESM_SRC = "https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.esm.js";
const NOMODULE_SRC = "https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.js";

export function IonIconsLoader() {
  useEffect(() => {
    if (document.querySelector('script[data-ionicons-loader="1"]')) {
      return;
    }

    const esm = document.createElement("script");
    esm.type = "module";
    esm.src = ESM_SRC;
    esm.dataset.ioniconsLoader = "1";
    document.head.appendChild(esm);

    const fallback = document.createElement("script");
    fallback.noModule = true;
    fallback.src = NOMODULE_SRC;
    fallback.dataset.ioniconsLoader = "1";
    document.head.appendChild(fallback);
  }, []);

  return null;
}

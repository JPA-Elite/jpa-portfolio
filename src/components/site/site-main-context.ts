import { createContext, useContext, type RefObject } from "react";

export const SiteMainContext = createContext<RefObject<HTMLElement | null> | null>(null);

export function use_site_main(): RefObject<HTMLElement | null> | null {
  return useContext(SiteMainContext);
}

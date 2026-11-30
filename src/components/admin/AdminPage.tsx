import type { ReactNode } from "react";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { FlashToasts } from "@/components/admin/FlashToasts";
import type { FlashMessage } from "@/security/flash";

export function AdminPage({
  page_key,
  title,
  messages,
  head,
  children,
}: {
  page_key: string;
  title: string;
  messages: FlashMessage[];
  head?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <title>{title}</title>
      <PageStyles page_key={page_key} />
      {head}
      {children}
      <FlashToasts messages={messages} />
      <PageScripts page_key={page_key} />
    </>
  );
}

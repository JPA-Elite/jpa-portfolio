"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

export function AdminNavLink({
  href,
  className,
  tooltip,
  children,
}: {
  href: string;
  className?: string;
  tooltip?: string;
  children: ReactNode;
}) {
  const router = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    router.push(href);
  };

  return (
    <a href={href} className={className} onClick={handleClick} data-sidebar-tooltip={tooltip}>
      {children}
    </a>
  );
}

"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

export function AdminNavLink({
  href,
  className,
  tooltip,
  onNavigate,
  children,
}: {
  href: string;
  className?: string;
  tooltip?: string;
  onNavigate?: (href: string) => void;
  children: ReactNode;
}) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    onNavigate?.(href);
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
  };

  return (
    <Link
      href={href}
      prefetch
      className={className}
      data-sidebar-tooltip={tooltip}
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}

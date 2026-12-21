"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export function FocusLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <Link ref={ref} href={href} className={className}>
      {children}
    </Link>
  );
}

import Link from "next/link";
import { useId } from "react";
import { ChevronLeftIcon } from "lucide-react";
import { pageType } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";

const widths = {
  narrow: "max-w-xl",
  default: "max-w-3xl",
  wide: "max-w-5xl",
  full: "max-w-none",
} as const;

/**
 * Page body inside the app shell. The shell owns `<main>` and its padding, so this is a plain div.
 * Sections are spaced with `--page-gap` (1.5rem).
 */
export function PageContainer({
  size = "default",
  className,
  children,
}: {
  size?: keyof typeof widths;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-(--page-gap)", widths[size], className)}>{children}</div>
  );
}

/** A standalone page outside the app shell. It owns the `<main>` landmark and the page padding. */
export function PublicPage({
  size = "default",
  className,
  children,
}: {
  size?: keyof typeof widths;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="px-4 py-8 md:px-6">
      <PageContainer size={size} className={className}>
        {children}
      </PageContainer>
    </main>
  );
}

/**
 * Prefer this for header/section actions so each surface keeps one primary CTA.
 * Put outline/ghost controls in `secondary`; the filled default button in `primary`.
 */
export function PageActions({
  primary,
  secondary,
  className,
}: {
  primary?: React.ReactNode;
  secondary?: React.ReactNode;
  className?: string;
}) {
  if (!primary && !secondary) return null;
  return (
    <div role="group" aria-label="Page actions" data-slot="page-actions" className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      {secondary ? (
        <div data-slot="page-actions-secondary" className="flex flex-wrap items-center gap-2">
          {secondary}
        </div>
      ) : null}
      {primary ? <div data-slot="page-actions-primary">{primary}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  back,
  backLink,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  backLink?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-2", className)}>
      {backLink ??
        (back ? (
          <Link
            href={back.href}
            className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground md:min-h-0"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            {back.label}
          </Link>
        ) : null)}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className={`${pageType.title} min-w-0 break-words`}>{title}</h1>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {description ? <p className={pageType.helper}>{description}</p> : null}
    </header>
  );
}

/** A titled section. The heading labels the region for assistive technology. */
export function PageSection({
  title,
  description,
  actions,
  className,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={id} className={pageType.section}>
            {title}
          </h2>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        {description ? <p className={pageType.helper}>{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

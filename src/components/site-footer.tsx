import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 pb-8 pt-10 text-sm text-[var(--ink-muted)] sm:px-8">
      <Link
        href="/"
        className="transition-colors hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
      >
        Event Radar
      </Link>
      <Link
        href="/impressum"
        className="transition-colors hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
      >
        Impressum
      </Link>
    </footer>
  );
}

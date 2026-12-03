import Link from "next/link";
import { formatAppVersionLabel, getAppVersion } from "@/lib/app-version";

export async function SiteFooter() {
  "use cache";
  const label = formatAppVersionLabel(getAppVersion().version);

  return (
    <footer className="mx-auto grid w-full max-w-3xl grid-cols-3 items-center gap-4 px-5 pb-8 pt-10 text-sm text-[var(--ink-muted)] sm:px-8">
      <Link
        href="/"
        className="justify-self-start transition-colors hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
      >
        Event Radar
      </Link>
      {label ? (
        <p className="justify-self-center tabular-nums" aria-label="Version">
          {label}
        </p>
      ) : (
        <span />
      )}
      <Link
        href="/impressum"
        className="justify-self-end transition-colors hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
      >
        Impressum
      </Link>
    </footer>
  );
}

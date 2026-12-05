import type { Metadata } from "next";
import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { FeedErrorState, FeedLoadingState } from "@/components/feed-states";
import { FeedPanel } from "@/components/feed-panel";
import { RefreshControl } from "@/components/refresh-control";
import { ScanFailures } from "@/components/scan-status";
import { SiteFooter } from "@/components/site-footer";
import { createEventMetadata } from "@/lib/site-metadata";
import { getFeed, getFeedEvent } from "@/lib/store";
import type { Event, VenueScanStatus } from "@/packages/events";
import type { CatalogChip } from "@/packages/venues";
import { parseEventShareParams } from "@/packages/merkliste/event-share";

type HomeProps = {
  searchParams: Promise<{ event?: string | string[] }>;
};

function firstQueryValue(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
}

export async function generateMetadata({
  searchParams,
}: HomeProps): Promise<Metadata> {
  const params = await searchParams;
  const { fingerprint } = parseEventShareParams({
    event: firstQueryValue(params.event),
  });
  if (!fingerprint) return {};
  await connection();
  const event = await getFeedEvent(fingerprint);
  if (!event) return {};
  return createEventMetadata(event);
}

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(20,90,100,0.18),_transparent_55%),linear-gradient(180deg,#f3efe6_0%,#e7eef0_48%,#d9e4e6_100%)]" />
        <div className="absolute inset-0 opacity-[0.35] [background-image:repeating-linear-gradient(105deg,transparent_0_2px,rgba(20,40,45,0.03)_2px_3px)]" />
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-16">
        <header className="animate-[fade-rise_0.7s_ease-out_both]">
          <p className="text-sm tracking-[0.2em] text-[var(--ink-muted)] uppercase">
            Karlsruhe
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-5xl leading-[0.95] tracking-tight text-[var(--ink)] sm:text-6xl">
            Event Radar
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
            Programme aus Karlsruhe. Merk dir Termine, teile einen Link, und
            sieh unter Gemeinsam, wohin ihr beide wollt.
          </p>
        </header>

        <Suspense fallback={<FeedLoadingState />}>
          <FeedSection />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}

async function FeedSection() {
  await connection();

  let events: Event[] = [];
  let beyondWindowCount = 0;
  let scannedAt: string | null = null;
  let statuses: VenueScanStatus[] = [];
  let feedPlaces: CatalogChip[] = [];
  let error: string | null = null;

  try {
    const feed = await getFeed();
    events = feed.events;
    beyondWindowCount = feed.beyondWindowCount;
    scannedAt = feed.scannedAt || null;
    statuses = feed.statuses;
    feedPlaces = feed.places ?? [];
  } catch (err) {
    unstable_rethrow(err);
    error = err instanceof Error ? err.message : "Feed konnte nicht geladen werden";
  }

  const scannedLabel = scannedAt
    ? new Intl.DateTimeFormat("de-DE", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Europe/Berlin",
      }).format(new Date(scannedAt))
    : null;

  return (
    <div className="flex flex-1 flex-col">
      <section
        className="animate-[fade-rise_0.8s_ease-out_0.12s_both]"
        aria-label="Event-Feed"
      >
        <RefreshControl scannedLabel={scannedLabel} />
        <ScanFailures statuses={statuses} />
        {error ? (
          <FeedErrorState detail={error} />
        ) : (
          <FeedPanel
            events={events}
            beyondWindowCount={beyondWindowCount}
            scannedAt={scannedAt}
            places={feedPlaces}
          />
        )}
      </section>

      <footer className="mt-auto border-t border-[var(--ink-line)] pt-6 pb-2">
        <p className="text-xs tracking-wide text-[var(--ink-muted)]">
          Quellen werden regelmäßig gescannt. Fehlgeschlagene Venues melden wir
          oben am Feed.
        </p>
      </footer>
    </div>
  );
}

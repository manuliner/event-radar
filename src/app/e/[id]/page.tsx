import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { EventPermalinkView } from "@/components/event-permalink-view";
import { FeedLoadingState } from "@/components/feed-states";
import { SiteFooter } from "@/components/site-footer";
import { createEventMetadata } from "@/lib/site-metadata";
import { getFeedEvent } from "@/lib/store";
import { isEventPermalinkId } from "@/packages/events/permalink";

type EventPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { id } = await params;
  await connection();
  const event = await getFeedEvent(id);
  if (!event) return {};
  return createEventMetadata(event);
}

async function EventPermalinkBody({ params }: EventPageProps) {
  const { id } = await params;
  await connection();
  if (!isEventPermalinkId(id)) notFound();
  const event = await getFeedEvent(id);
  if (!event) notFound();
  return <EventPermalinkView event={event} />;
}

export default function EventPermalinkPage({ params }: EventPageProps) {
  return (
    <div className="relative flex flex-1 flex-col">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(20,90,100,0.18),_transparent_55%),linear-gradient(180deg,#f3efe6_0%,#e7eef0_48%,#d9e4e6_100%)]" />
        <div className="absolute inset-0 opacity-[0.35] [background-image:repeating-linear-gradient(105deg,transparent_0_2px,rgba(20,40,45,0.03)_2px_3px)]" />
      </div>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-16">
        <Suspense fallback={<FeedLoadingState />}>
          <EventPermalinkBody params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

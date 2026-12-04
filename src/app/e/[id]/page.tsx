import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createEventMetadata } from "@/lib/site-metadata";
import { getFeedEvent } from "@/lib/store";
import { isEventPermalinkId } from "@/packages/events/permalink";
import { eventSharePath } from "@/packages/merkliste/event-share";

type EventPageProps = {
  params: Promise<{ id: string }>;
};

export const instant = false;

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { id } = await params;
  await connection();
  const event = await getFeedEvent(id);
  if (!event) return {};
  return createEventMetadata(event);
}

export default async function EventOpenGraphRedirectPage({
  params,
}: EventPageProps) {
  const { id } = await params;
  if (!isEventPermalinkId(id)) notFound();
  redirect(eventSharePath(id));
}

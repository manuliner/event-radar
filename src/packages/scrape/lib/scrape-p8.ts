import type { Listing } from "@/packages/events";
import { fetchText } from "./fetch-text";
import { parseP8Graphql } from "./parsers";

const P8_GRAPHQL_URL = "https://backend.p-acht.org/api/graphql";
const P8_EVENTS_QUERY = `query EventRadarP8($start: DateTime!) {
  events(orderBy: { dateFrom: asc }, where: { dateFrom: { gte: $start } }) {
    name
    slug
    dateFrom
    dateTo
    pretixUrl
    image { url }
    location { name }
    description { document }
  }
}`;

/** Fetch upcoming P8 events via Keystone GraphQL (flyers + copy). */
export async function scrapeP8(): Promise<Listing[]> {
  const start = new Date().toISOString();
  const body = await fetchText(P8_GRAPHQL_URL, {
    accept: "application/json",
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({
      query: P8_EVENTS_QUERY,
      variables: { start },
    }),
  });
  return parseP8Graphql(body);
}

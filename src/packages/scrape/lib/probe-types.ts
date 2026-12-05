export type ParserFamilyId =
  | "gancio"
  | "tribe"
  | "json-events"
  | "html-cards"
  | "json-ld"
  | "ics"
  | "next-data";

export type ProbeSample = {
  title: string;
  startsAt: string;
  url: string;
  locationHint?: string | null;
};

export type ParserProfile = {
  family: ParserFamilyId;
  itemSelector?: string;
  titleSelector?: string;
  dateSelector?: string;
};

export type ProbeCandidate = {
  family: ParserFamilyId;
  score: number;
  samples: ProbeSample[];
  profile: ParserProfile;
  reason: string;
  /** URL whose body produced this candidate (Source page or same-origin well-known). */
  fetchedUrl?: string;
};

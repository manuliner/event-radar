import { createListId } from "@/lib/merkliste-id";
import { sql } from "@/lib/db";

export type VenueSuggestion = {
  id: string;
  name: string;
  url: string;
  note: string;
  createdAt: string;
};

const MAX_NAME = 120;
const MAX_NOTE = 500;
const MAX_URL = 500;

export function normalizeVenueSuggestionInput(value: unknown): {
  name: string;
  url: string;
  note: string;
} | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const name =
    typeof record.name === "string" ? record.name.trim().slice(0, MAX_NAME) : "";
  const urlRaw =
    typeof record.url === "string" ? record.url.trim().slice(0, MAX_URL) : "";
  const note =
    typeof record.note === "string" ? record.note.trim().slice(0, MAX_NOTE) : "";
  if (!name || !urlRaw) return null;
  let url: URL;
  try {
    url = new URL(urlRaw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }
  return { name, url: url.toString(), note };
}

type SuggestionRow = {
  id: string;
  name: string;
  url: string;
  note: string;
  created_at: string | Date;
};

function rowToSuggestion(row: SuggestionRow): VenueSuggestion {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    note: row.note ?? "",
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function listVenueSuggestions(): Promise<VenueSuggestion[]> {
  const rows = await sql<SuggestionRow>(
    `select id, name, url, note, created_at
     from venue_suggestions
     order by created_at desc`,
  );
  return rows.map(rowToSuggestion);
}

export async function createVenueSuggestion(input: {
  name: string;
  url: string;
  note: string;
}): Promise<VenueSuggestion> {
  const id = createListId();
  const createdAt = new Date().toISOString();
  const rows = await sql<SuggestionRow>(
    `insert into venue_suggestions (id, name, url, note, created_at)
     values ($1, $2, $3, $4, $5::timestamptz)
     returning id, name, url, note, created_at`,
    [id, input.name, input.url, input.note, createdAt],
  );
  return rowToSuggestion(rows[0]!);
}

export async function deleteVenueSuggestion(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `delete from venue_suggestions where id = $1 returning id`,
    [id],
  );
  return rows.length > 0;
}

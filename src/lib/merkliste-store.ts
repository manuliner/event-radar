import { promises as fs } from "node:fs";
import path from "node:path";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { isValidListId } from "@/lib/merkliste-id";

const LISTS_DIR = path.join(process.cwd(), ".data", "lists");

function listPath(id: string): string {
  // id is validated before any path join — never concatenate raw input.
  return path.join(LISTS_DIR, `${id}.json`);
}

export async function readMerkliste(
  id: string,
): Promise<MerklisteDocument | null> {
  if (!isValidListId(id)) return null;
  try {
    const raw = await fs.readFile(listPath(id), "utf8");
    return parseMerklisteDocument(JSON.parse(raw) as unknown, id);
  } catch {
    return null;
  }
}

export async function writeMerkliste(
  document: MerklisteDocument,
): Promise<MerklisteDocument> {
  if (!isValidListId(document.id)) {
    throw new Error("Invalid Merkliste id");
  }
  const next: MerklisteDocument = {
    ...document,
    updatedAt: new Date().toISOString(),
  };
  await fs.mkdir(LISTS_DIR, { recursive: true });
  const target = listPath(document.id);
  const tmp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(next), "utf8");
  await fs.rename(tmp, target);
  return next;
}

/** Create only when missing — used for first PUT of a brand-new share token. */
export async function ensureMerkliste(
  id: string,
): Promise<MerklisteDocument> {
  const existing = await readMerkliste(id);
  if (existing) return existing;
  return writeMerkliste(createEmptyMerkliste(id));
}

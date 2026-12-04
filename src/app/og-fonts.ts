import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type OgFont = {
  name: string;
  data: Buffer;
  weight: 400 | 500 | 600;
  style: "normal";
};

async function readFont(fileName: string): Promise<Buffer> {
  return readFile(join(process.cwd(), "src/app/og-fonts", fileName));
}

/** Brand fonts for ImageResponse; empty if the subset files are missing. */
export async function loadOgFonts(): Promise<OgFont[]> {
  try {
    const [display, sans, sansMedium] = await Promise.all([
      readFont("fraunces-latin-600.ttf"),
      readFont("ibm-plex-sans-latin-400.ttf"),
      readFont("ibm-plex-sans-latin-500.ttf"),
    ]);
    return [
      { name: "Fraunces", data: display, weight: 600, style: "normal" },
      { name: "IBM Plex Sans", data: sans, weight: 400, style: "normal" },
      {
        name: "IBM Plex Sans",
        data: sansMedium,
        weight: 500,
        style: "normal",
      },
    ];
  } catch {
    return [];
  }
}

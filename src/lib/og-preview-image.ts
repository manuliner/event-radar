import sharp from "sharp";

const MAX_BYTES = 8_000_000;

function sniffLooksLikeImage(bytes: Buffer): boolean {
  if (bytes.length < 12) return false;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return true; // jpeg
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e) return true; // png
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return true; // gif
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return true;
  }
  return bytes.toString("ascii", 4, 8) === "ftyp"; // avif/heic container
}

/** Cover-crop a Venue teaser to the 1200×630 PNG Messenger/WhatsApp expect. */
export async function rasterPreviewImage(bytes: Buffer): Promise<string | null> {
  if (!bytes.length || bytes.length > MAX_BYTES) return null;
  try {
    const png = await sharp(bytes)
      .rotate()
      .resize(1200, 630, { fit: "cover", position: "attention" })
      .png({ compressionLevel: 8 })
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Fetch a Venue teaser as a PNG data URL for ImageResponse, or null on failure. */
export async function loadEventPreviewImage(
  imageUrl: string | null,
): Promise<string | null> {
  if (!imageUrl) return null;
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== "https:") return null;
    const res = await fetch(imageUrl, {
      headers: {
        Accept: "image/avif,image/webp,image/jpeg,image/png,image/gif,image/*",
        "User-Agent":
          "Mozilla/5.0 (compatible; EventRadar/1.0; +https://radar.loco.vision)",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "")
      .split(";")[0]
      ?.trim()
      .toLowerCase();
    if (type?.includes("svg") || type?.includes("xml")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!sniffLooksLikeImage(buf) && !(type?.startsWith("image/"))) return null;
    return rasterPreviewImage(buf);
  } catch {
    return null;
  }
}

import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { rasterPreviewImage } from "./og-preview-image";

describe("rasterPreviewImage", () => {
  it("turns a tiny JPEG into a 1200×630 PNG data URL", async () => {
    const jpeg = await sharp({
      create: {
        width: 40,
        height: 30,
        channels: 3,
        background: "#0f6e6a",
      },
    })
      .jpeg()
      .toBuffer();
    const dataUrl = await rasterPreviewImage(jpeg);
    expect(dataUrl?.startsWith("data:image/png;base64,")).toBe(true);
    const png = Buffer.from(dataUrl!.slice("data:image/png;base64,".length), "base64");
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it("accepts WebP posters that venues serve with a .png filename", async () => {
    const webp = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: "#c45c26",
      },
    })
      .webp()
      .toBuffer();
    const dataUrl = await rasterPreviewImage(webp);
    expect(dataUrl?.startsWith("data:image/png;base64,")).toBe(true);
  });
});

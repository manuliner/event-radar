import { ImageResponse } from "next/og";
import { loadOgFonts } from "../og-fonts";
import { SiteOgMarkup } from "../og-markup";
import { SITE_OG_IMAGE_SIZE } from "@/lib/site-metadata";

export async function GET() {
  const fonts = await loadOgFonts();
  return new ImageResponse(<SiteOgMarkup />, { ...SITE_OG_IMAGE_SIZE, fonts });
}

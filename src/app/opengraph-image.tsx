import { ImageResponse } from "next/og";
import { loadOgFonts } from "./og-fonts";
import { SiteOgMarkup } from "./og-markup";
import {
  SITE_OG_IMAGE_ALT,
  SITE_OG_IMAGE_SIZE,
  SITE_OG_IMAGE_TYPE,
} from "@/lib/site-metadata";

export const alt = SITE_OG_IMAGE_ALT;
export const size = SITE_OG_IMAGE_SIZE;
export const contentType = SITE_OG_IMAGE_TYPE;

export default async function OpenGraphImage() {
  const fonts = await loadOgFonts();
  return new ImageResponse(<SiteOgMarkup />, { ...size, fonts });
}

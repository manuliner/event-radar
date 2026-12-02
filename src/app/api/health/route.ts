import { NextResponse } from "next/server";
import { getAppVersion } from "@/lib/app-version";

/** Blackbox health for watchtower / release verification. */
export async function GET() {
  const { version, buildTime } = getAppVersion();
  return NextResponse.json({
    status: "ok",
    version,
    buildTime,
    timestamp: new Date().toISOString(),
  });
}

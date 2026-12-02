import { NextResponse } from "next/server";

/** Blackbox health for watchtower / load balancers (infra observability contract). */
export async function GET() {
  return NextResponse.json({ status: "ok" });
}

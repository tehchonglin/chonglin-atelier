import { NextResponse } from "next/server";
import { maskSession, resolveCredentials } from "@/lib/session";

export async function GET() {
  const resolved = await resolveCredentials();
  if (!resolved) {
    return NextResponse.json({
      authenticated: false,
      source: null,
      masked: null,
    });
  }
  return NextResponse.json({
    authenticated: true,
    source: resolved.source,
    masked: maskSession(resolved.creds),
  });
}

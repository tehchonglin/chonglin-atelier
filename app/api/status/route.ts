import { NextResponse } from "next/server";
import { isBlobConfigured, isDatabaseConfigured } from "@/lib/db";
import { isNvidiaConfigured } from "@/lib/nvidia";
import { maskSession, resolveCredentials } from "@/lib/session";

export async function GET() {
  const resolved = await resolveCredentials();
  return NextResponse.json({
    authenticated: Boolean(resolved),
    source: resolved?.source ?? null,
    database: resolved ? true : isDatabaseConfigured(),
    blob: resolved ? true : isBlobConfigured(),
    nvidia: resolved ? true : isNvidiaConfigured(),
    masked: resolved ? maskSession(resolved.creds) : null,
  });
}

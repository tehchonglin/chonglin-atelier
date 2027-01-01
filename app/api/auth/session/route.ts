import { NextResponse } from "next/server";
import { maskSession, resolveCredentials } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const resolved = await resolveCredentials();
  const headers = { "Cache-Control": "no-store, max-age=0" };
  if (!resolved) {
    return NextResponse.json(
      {
        authenticated: false,
        source: null,
        masked: null,
      },
      { headers },
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      source: resolved.source,
      masked: maskSession(resolved.creds),
    },
    { headers },
  );
}

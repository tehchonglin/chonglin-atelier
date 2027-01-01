import { NextResponse } from "next/server";
import { AuthError, handleApiError } from "@/lib/api-error";
import { ensureSchema } from "@/lib/db";
import { resolveCredentials } from "@/lib/session";

export async function POST() {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) {
      throw new AuthError();
    }
    await ensureSchema(resolved.creds.databaseUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "Failed to initialize database schema.");
  }
}

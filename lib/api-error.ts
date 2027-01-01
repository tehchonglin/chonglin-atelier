import { NextResponse } from "next/server";
import { ConfigError, isMissingTableError } from "@/lib/db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AuthError extends Error {
  readonly code = "AUTH_REQUIRED";
  readonly status = 401;

  constructor(
    message = "Connect your Neon Postgres, Vercel Blob, and NVIDIA NIM keys to continue.",
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function handleApiError(err: unknown, fallbackMessage: string) {
  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: err.message, code: err.code, authRequired: true },
      { status: err.status },
    );
  }
  if (err instanceof ConfigError) {
    return NextResponse.json(
      { error: err.message, code: err.code, setupRequired: true },
      { status: err.status },
    );
  }
  if (isMissingTableError(err)) {
    return NextResponse.json(
      {
        error:
          "Database tables are not initialized yet. Open Account & backend and click 'Run DB schema init'.",
        code: "SCHEMA_NOT_INITIALIZED",
        setupRequired: true,
      },
      { status: 503 },
    );
  }
  console.error(fallbackMessage, err);
  const message =
    err instanceof Error && err.message ? err.message : fallbackMessage;
  return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
}

import { NextRequest, NextResponse } from "next/server";
import { createDbClient, ensureSchema } from "@/lib/db";
import {
  detectAiProvider,
  getDefaultModels,
} from "@/lib/nvidia";
import { maskSession, resolveCredentials, setSessionCookie } from "@/lib/session";

interface ConnectBody {
  nvidiaApiKey?: string;
  databaseUrl?: string;
  blobToken?: string;
  visionModel?: string;
  stylistModel?: string;
  autoInitSchema?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ConnectBody;
    const existing = await resolveCredentials();

    const nvidiaApiKey =
      String(body.nvidiaApiKey || "").trim() || existing?.creds.nvidiaApiKey || "";
    const databaseUrl =
      String(body.databaseUrl || "").trim() || existing?.creds.databaseUrl || "";
    const blobToken =
      String(body.blobToken || "").trim() || existing?.creds.blobToken || "";

    const provider = detectAiProvider(nvidiaApiKey);
    const providerDefaults = getDefaultModels(provider);

    const rawVision = String(body.visionModel || "").trim();
    const rawStylist = String(body.stylistModel || "").trim();
    const isGeminiMismatch =
      provider === "gemini" && rawVision.includes("/");
    const isNvidiaMismatch =
      provider === "nvidia" && /^gemini/i.test(rawVision);

    const visionModel =
      !rawVision || isGeminiMismatch || isNvidiaMismatch
        ? (existing && detectAiProvider(existing.creds.nvidiaApiKey) === provider
            ? existing.creds.visionModel
            : providerDefaults.visionModel)
        : rawVision;
    const stylistModel =
      !rawStylist ||
      (provider === "gemini" && rawStylist.includes("/")) ||
      (provider === "nvidia" && /^gemini/i.test(rawStylist))
        ? (existing && detectAiProvider(existing.creds.nvidiaApiKey) === provider
            ? existing.creds.stylistModel
            : providerDefaults.stylistModel)
        : rawStylist;

    const autoInitSchema =
      typeof body.autoInitSchema === "boolean"
        ? body.autoInitSchema
        : !existing;

    if (!nvidiaApiKey || !databaseUrl || !blobToken) {
      return NextResponse.json(
        { error: "AI API key (NVIDIA or Gemini), Neon Postgres URL, and Vercel Blob token are all required." },
        { status: 400 },
      );
    }

    if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
      return NextResponse.json(
        { error: "Neon Postgres URL must start with postgresql:// or postgres://." },
        { status: 400 },
      );
    }

    // Verify live Postgres connectivity before persisting the encrypted session cookie
    const sql = createDbClient(databaseUrl);
    await sql`SELECT 1 AS ok`;

    let schemaInitialized = false;
    if (autoInitSchema) {
      await ensureSchema(databaseUrl);
      schemaInitialized = true;
    }

    const creds = {
      nvidiaApiKey,
      databaseUrl,
      blobToken,
      visionModel,
      stylistModel,
    };

    const response = NextResponse.json({
      ok: true,
      masked: maskSession(creds),
      schemaInitialized,
    });
    setSessionCookie(response, creds);
    return response;
  } catch (err) {
    console.error("Failed to verify BYOK credentials:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Could not connect to Neon Postgres with the provided URL.";
    return NextResponse.json({ error: message, code: "CONNECT_FAILED" }, { status: 400 });
  }
}

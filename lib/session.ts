import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  DEFAULT_STYLIST_MODEL,
  DEFAULT_VISION_MODEL,
  detectAiProvider,
  getDefaultModels,
  type AiProvider,
} from "@/lib/nvidia";

export const SESSION_COOKIE_NAME = "ca_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export interface SessionCredentials {
  nvidiaApiKey: string;
  databaseUrl: string;
  blobToken: string;
  aiProvider?: AiProvider;
  visionModel: string;
  stylistModel: string;
}

export interface MaskedSession {
  dbHost: string;
  blobMasked: string;
  nvidiaMasked: string;
  aiProvider: AiProvider;
  visionModel: string;
  stylistModel: string;
}

export interface ResolvedSession {
  creds: SessionCredentials;
  source: "cookie" | "env";
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    "chonglin-atelier-dev-secret-set-SESSION_SECRET-in-prod";
  return createHash("sha256").update(secret).digest();
}

export function encryptCredentials(creds: SessionCredentials): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const payload = Buffer.from(JSON.stringify(creds), "utf8");
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptCredentials(token: string): SessionCredentials | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length <= IV_LENGTH + TAG_LENGTH) return null;
    const iv = raw.subarray(0, IV_LENGTH);
    const tag = raw.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const ciphertext = raw.subarray(IV_LENGTH + TAG_LENGTH);
    const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(decrypted) as Partial<SessionCredentials>;
    if (!parsed.nvidiaApiKey || !parsed.databaseUrl || !parsed.blobToken) return null;
    const nvidiaApiKey = String(parsed.nvidiaApiKey).trim();
    const aiProvider: AiProvider =
      parsed.aiProvider === "gemini" || parsed.aiProvider === "nvidia"
        ? parsed.aiProvider
        : detectAiProvider(nvidiaApiKey);
    const defaults = getDefaultModels(aiProvider);
    return {
      nvidiaApiKey,
      databaseUrl: String(parsed.databaseUrl).trim(),
      blobToken: String(parsed.blobToken).trim(),
      aiProvider,
      visionModel: String(parsed.visionModel || defaults.visionModel).trim() || defaults.visionModel,
      stylistModel: String(parsed.stylistModel || defaults.stylistModel).trim() || defaults.stylistModel,
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, creds: SessionCredentials): void {
  response.cookies.set(SESSION_COOKIE_NAME, encryptCredentials(creds), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function resolveCredentials(): Promise<ResolvedSession | null> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawCookie) {
    const creds = decryptCredentials(rawCookie);
    if (creds) {
      return { creds, source: "cookie" };
    }
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  const nvidiaApiKey =
    process.env.NVIDIA_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();

  if (databaseUrl && blobToken && nvidiaApiKey) {
    const defaults = getDefaultModels(detectAiProvider(nvidiaApiKey));
    return {
      creds: {
        databaseUrl,
        blobToken,
        nvidiaApiKey,
        visionModel: process.env.VISION_MODEL?.trim() || defaults.visionModel,
        stylistModel: process.env.STYLIST_MODEL?.trim() || defaults.stylistModel,
      },
      source: "env",
    };
  }

  return null;
}

export function maskSecret(value: string, prefix: string): string {
  const trimmed = value.trim();
  const tail = trimmed.length > 4 ? trimmed.slice(-4) : "••••";
  return `${prefix}••••${tail}`;
}

export function extractDbHost(databaseUrl: string): string {
  try {
    const parsed = new URL(databaseUrl);
    return parsed.hostname || "postgres-host";
  } catch {
    const match = databaseUrl.match(/@([^/:?]+)/);
    return match?.[1] || "postgres-host";
  }
}

export function maskSession(creds: SessionCredentials): MaskedSession {
  const aiProvider: AiProvider =
    creds.aiProvider === "gemini" || creds.aiProvider === "nvidia"
      ? creds.aiProvider
      : detectAiProvider(creds.nvidiaApiKey);
  const keyPrefix =
    aiProvider === "gemini"
      ? /^AQ\./i.test(creds.nvidiaApiKey.trim())
        ? "AQ."
        : "AIza"
      : "nvapi-";
  return {
    dbHost: extractDbHost(creds.databaseUrl),
    blobMasked: maskSecret(creds.blobToken, "vercel_blob_rw_"),
    nvidiaMasked: maskSecret(creds.nvidiaApiKey, keyPrefix),
    aiProvider,
    visionModel: creds.visionModel,
    stylistModel: creds.stylistModel,
  };
}

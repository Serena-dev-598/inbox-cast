import crypto from "node:crypto";
import { env } from "@/lib/env";

const STATE_TTL_MS = 10 * 60 * 1000;

export function signOauthState(userId: string, provider: "GMAIL" | "OUTLOOK"): string {
  const payload = {
    userId,
    provider,
    nonce: crypto.randomBytes(8).toString("hex"),
    ts: Date.now(),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", env.NEXTAUTH_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
}

export function verifyOauthState(
  state: string | null | undefined,
): { userId: string; provider: "GMAIL" | "OUTLOOK" } | null {
  if (!state) return null;
  const [data, signature] = state.split(".");
  if (!data || !signature) return null;

  const expected = crypto
    .createHmac("sha256", env.NEXTAUTH_SECRET)
    .update(data)
    .digest("base64url");
  if (expected !== signature) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as {
      userId: string;
      provider: "GMAIL" | "OUTLOOK";
      ts: number;
    };
    if (Date.now() - payload.ts > STATE_TTL_MS) return null;
    return { userId: payload.userId, provider: payload.provider };
  } catch {
    return null;
  }
}

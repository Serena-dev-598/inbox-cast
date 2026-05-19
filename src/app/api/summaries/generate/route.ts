import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";

import { auth } from "@/auth";
import { isValidIanaTimeZone } from "@/lib/timezones";
import { generateDailySummary } from "@/server/summaries/service";
import { serializeSummary } from "@/server/summaries/serialize";

const schema = z.object({
  provider: z.enum(["GMAIL", "OUTLOOK"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  timeZone: z
    .string()
    .min(1)
    .refine((value) => isValidIanaTimeZone(value), "Use a valid IANA time zone"),
});

export const maxDuration = 120;

function formatGenerateError(error: unknown): { status: number; body: Record<string, string | undefined> } {
  if (error instanceof OpenAI.APIError) {
    const nested =
      error.error && typeof error.error === "object"
        ? JSON.stringify(error.error)
        : error.error != null
          ? String(error.error)
          : "";
    const message = [error.message, nested].filter(Boolean).join(" | ");
    const status =
      typeof error.status === "number" && error.status >= 400 && error.status < 500
        ? error.status
        : 502;
    return {
      status,
      body: {
        error: message || "OpenAI request failed",
        code: error.code ?? undefined,
        param: error.param ?? undefined,
        type: error.type ?? undefined,
      },
    };
  }

  if (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: string }).name === "GaxiosError" &&
    "response" in error
  ) {
    const g = error as { message: string; response?: { status?: number; data?: unknown } };
    const data = g.response?.data;
    const extra =
      data !== undefined
        ? typeof data === "object" && data !== null
          ? JSON.stringify(data)
          : String(data)
        : "";
    const message = [g.message, extra].filter(Boolean).join(" | ");
    const st = g.response?.status;
    const status = typeof st === "number" && st >= 400 && st < 500 ? st : 502;
    return { status, body: { error: message } };
  }

  if (error instanceof Error) {
    const message = error.message;
    const status = message.toLowerCase().includes("no active") ? 400 : 500;
    return { status, body: { error: message } };
  }
  return { status: 500, body: { error: "Failed to generate summary" } };
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  try {
    const summary = await generateDailySummary({
      userId: session.user.id,
      provider: parsed.data.provider,
      date: parsed.data.date,
      timeZone: parsed.data.timeZone,
    });
    return NextResponse.json({ summary: serializeSummary(summary) });
  } catch (error) {
    console.error("[api/summaries/generate]", error);
    const { status, body } = formatGenerateError(error);
    return NextResponse.json(body, { status });
  }
}

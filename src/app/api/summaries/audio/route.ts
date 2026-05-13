import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { generateSummaryAudio } from "@/server/summaries/service";
import { serializeSummary } from "@/server/summaries/serialize";

const schema = z.object({
  provider: z.enum(["GMAIL", "OUTLOOK"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
});

export const maxDuration = 60;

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
    const summary = await generateSummaryAudio({
      userId: session.user.id,
      provider: parsed.data.provider,
      date: parsed.data.date,
    });
    return NextResponse.json({ summary: serializeSummary(summary) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate audio";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

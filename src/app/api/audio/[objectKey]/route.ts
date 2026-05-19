import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/server/db/prisma";
import { readAudioFile } from "@/server/audio/tts";

function audioHeaders(
  body: Uint8Array,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    "Content-Type": "audio/mpeg",
    "Content-Length": String(body.byteLength),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-cache",
    ...extra,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ objectKey: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { objectKey: rawKey } = await params;
  const objectKey = rawKey.split("?")[0] ?? rawKey;
  const summary = await prisma.summary.findFirst({
    where: { audioObjectKey: objectKey, userId: session.user.id },
  });
  if (!summary) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const buffer = await readAudioFile(objectKey);
  if (!buffer) {
    return NextResponse.json({ error: "Audio file missing" }, { status: 404 });
  }
  const body = new Uint8Array(buffer);
  const total = body.byteLength;
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const start = Number.parseInt(match[1] ?? "0", 10);
      const end = match[2] ? Number.parseInt(match[2], 10) : total - 1;
      if (start >= 0 && start < total && end >= start && end < total) {
        const chunk = body.subarray(start, end + 1);
        return new Response(chunk, {
          status: 206,
          headers: audioHeaders(chunk, {
            "Content-Range": `bytes ${start}-${end}/${total}`,
          }),
        });
      }
    }
  }

  return new Response(body, { headers: audioHeaders(body) });
}

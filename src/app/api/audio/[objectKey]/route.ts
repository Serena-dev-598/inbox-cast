import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/server/db/prisma";
import { readAudioFile } from "@/server/audio/tts";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ objectKey: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { objectKey } = await params;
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
  return new Response(body, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "private, max-age=3600",
    },
  });
}

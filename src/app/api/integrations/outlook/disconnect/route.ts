import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { disconnectAccount } from "@/server/integrations/connected-account.service";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await disconnectAccount(session.user.id, "OUTLOOK");
  return NextResponse.json({ ok: true });
}

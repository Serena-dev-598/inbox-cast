import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { buildGmailAuthUrl } from "@/server/integrations/gmail/oauth";
import { signOauthState } from "@/server/integrations/state";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const state = signOauthState(session.user.id, "GMAIL");
  const url = buildGmailAuthUrl(state);
  return NextResponse.redirect(url);
}

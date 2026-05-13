import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { buildOutlookAuthUrl } from "@/server/integrations/outlook/oauth";
import { signOauthState } from "@/server/integrations/state";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const state = signOauthState(session.user.id, "OUTLOOK");
  const url = buildOutlookAuthUrl(state);
  return NextResponse.redirect(url);
}

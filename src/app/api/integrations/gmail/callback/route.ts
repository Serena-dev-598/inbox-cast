import { NextRequest, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { upsertConnectedAccount } from "@/server/integrations/connected-account.service";
import {
  exchangeGmailCode,
  fetchGmailUserInfo,
} from "@/server/integrations/gmail/oauth";
import { verifyOauthState } from "@/server/integrations/state";
import { GMAIL_SCOPES } from "@/server/integrations/oauth-config";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=gmail&status=error&reason=${encodeURIComponent(error)}`);
  }

  const state = verifyOauthState(stateParam);
  if (!state || state.provider !== "GMAIL" || !code) {
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=gmail&status=error&reason=invalid_state`);
  }

  try {
    const tokens = await exchangeGmailCode(code);
    const profile = await fetchGmailUserInfo(tokens.access_token);

    await upsertConnectedAccount({
      userId: state.userId,
      provider: "GMAIL",
      emailAddress: profile.email,
      externalAccountId: profile.sub,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
      scope: tokens.scope ?? GMAIL_SCOPES,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    });

    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?tab=gmail&integration=gmail&status=connected`);
  } catch (err) {
    console.error("[gmail callback]", err);
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=gmail&status=error&reason=callback_failed`);
  }
}

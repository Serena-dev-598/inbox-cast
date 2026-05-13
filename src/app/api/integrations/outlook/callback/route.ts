import { NextRequest, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { upsertConnectedAccount } from "@/server/integrations/connected-account.service";
import {
  exchangeOutlookCode,
  fetchOutlookUserInfo,
} from "@/server/integrations/outlook/oauth";
import { verifyOauthState } from "@/server/integrations/state";
import { OUTLOOK_SCOPES } from "@/server/integrations/oauth-config";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=outlook&status=error&reason=${encodeURIComponent(error)}`);
  }

  const state = verifyOauthState(stateParam);
  if (!state || state.provider !== "OUTLOOK" || !code) {
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=outlook&status=error&reason=invalid_state`);
  }

  try {
    const tokens = await exchangeOutlookCode(code);
    const profile = await fetchOutlookUserInfo(tokens.access_token);

    const emailAddress = profile.mail ?? profile.userPrincipalName ?? "unknown@outlook.com";

    await upsertConnectedAccount({
      userId: state.userId,
      provider: "OUTLOOK",
      emailAddress,
      externalAccountId: profile.id,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
      scope: tokens.scope ?? OUTLOOK_SCOPES,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    });

    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?tab=outlook&integration=outlook&status=connected`);
  } catch (err) {
    console.error("[outlook callback]", err);
    return NextResponse.redirect(`${env.APP_BASE_URL}/dashboard?integration=outlook&status=error&reason=callback_failed`);
  }
}

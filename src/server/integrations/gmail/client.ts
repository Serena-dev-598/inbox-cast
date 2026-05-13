import { google } from "googleapis";

import { env } from "@/lib/env";
import { refreshGmailAccessToken } from "@/server/integrations/gmail/oauth";
import { gmailRedirectUri } from "@/server/integrations/oauth-config";

export type GmailClient = ReturnType<typeof google.gmail>;

export async function createGmailClient(input: {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: Date | null;
}): Promise<GmailClient> {
  let accessToken = input.accessToken;
  let expiryFromRefresh: number | undefined;
  if (!accessToken && input.refreshToken) {
    const refreshed = await refreshGmailAccessToken(input.refreshToken);
    accessToken = refreshed.access_token;
    expiryFromRefresh = Date.now() + refreshed.expires_in * 1000;
  }
  const auth = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    gmailRedirectUri(),
  );
  auth.setCredentials({
    access_token: accessToken,
    refresh_token: input.refreshToken,
    expiry_date: expiryFromRefresh ?? input.tokenExpiresAt?.getTime(),
  });
  return google.gmail({ version: "v1", auth });
}

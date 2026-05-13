import { env } from "@/lib/env";
import {
  GMAIL_AUTH_URL,
  GMAIL_SCOPES,
  GMAIL_TOKEN_URL,
  GMAIL_USERINFO_URL,
  gmailRedirectUri,
} from "@/server/integrations/oauth-config";

export function buildGmailAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: gmailRedirectUri(),
    response_type: "code",
    scope: GMAIL_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${GMAIL_AUTH_URL}?${params.toString()}`;
}

export type GmailTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
  id_token?: string;
};

export async function exchangeGmailCode(code: string): Promise<GmailTokenResponse> {
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: gmailRedirectUri(),
    grant_type: "authorization_code",
  });

  const response = await fetch(GMAIL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gmail token exchange failed: ${response.status} ${text}`);
  }
  return (await response.json()) as GmailTokenResponse;
}

export async function refreshGmailAccessToken(refreshToken: string): Promise<GmailTokenResponse> {
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const response = await fetch(GMAIL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gmail token refresh failed: ${response.status} ${text}`);
  }
  return (await response.json()) as GmailTokenResponse;
}

export async function fetchGmailUserInfo(accessToken: string): Promise<{
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}> {
  const response = await fetch(GMAIL_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Failed to load Gmail user info (${response.status})`);
  }
  return response.json();
}

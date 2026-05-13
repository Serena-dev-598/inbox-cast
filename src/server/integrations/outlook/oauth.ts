import { env } from "@/lib/env";
import {
  OUTLOOK_AUTH_URL,
  OUTLOOK_SCOPES,
  OUTLOOK_TOKEN_URL,
  OUTLOOK_USERINFO_URL,
  outlookRedirectUri,
} from "@/server/integrations/oauth-config";

export function buildOutlookAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    redirect_uri: outlookRedirectUri(),
    response_type: "code",
    response_mode: "query",
    scope: OUTLOOK_SCOPES,
    state,
    prompt: "consent",
  });
  return `${OUTLOOK_AUTH_URL(env.MICROSOFT_TENANT_ID)}?${params.toString()}`;
}

export type OutlookTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
  id_token?: string;
};

export async function exchangeOutlookCode(code: string): Promise<OutlookTokenResponse> {
  const body = new URLSearchParams({
    code,
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    redirect_uri: outlookRedirectUri(),
    grant_type: "authorization_code",
    scope: OUTLOOK_SCOPES,
  });
  const response = await fetch(OUTLOOK_TOKEN_URL(env.MICROSOFT_TENANT_ID), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Outlook token exchange failed: ${response.status} ${text}`);
  }
  return (await response.json()) as OutlookTokenResponse;
}

export async function refreshOutlookAccessToken(refreshToken: string): Promise<OutlookTokenResponse> {
  const body = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
    scope: OUTLOOK_SCOPES,
  });
  const response = await fetch(OUTLOOK_TOKEN_URL(env.MICROSOFT_TENANT_ID), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Outlook token refresh failed: ${response.status} ${text}`);
  }
  return (await response.json()) as OutlookTokenResponse;
}

export async function fetchOutlookUserInfo(accessToken: string): Promise<{
  id: string;
  userPrincipalName?: string;
  mail?: string;
  displayName?: string;
}> {
  const response = await fetch(OUTLOOK_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Failed to load Microsoft user info (${response.status})`);
  }
  return response.json();
}

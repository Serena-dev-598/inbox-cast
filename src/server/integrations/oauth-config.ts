import { env } from "@/lib/env";

export const GMAIL_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
].join(" ");

export const OUTLOOK_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "https://graph.microsoft.com/Mail.Read",
  "https://graph.microsoft.com/User.Read",
].join(" ");

export const GMAIL_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GMAIL_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GMAIL_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

export const OUTLOOK_AUTH_URL = (tenant: string) =>
  `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`;
export const OUTLOOK_TOKEN_URL = (tenant: string) =>
  `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;
export const OUTLOOK_USERINFO_URL = "https://graph.microsoft.com/v1.0/me";

export function gmailRedirectUri() {
  return `${env.APP_BASE_URL}/api/integrations/gmail/callback`;
}

export function outlookRedirectUri() {
  return `${env.APP_BASE_URL}/api/integrations/outlook/callback`;
}

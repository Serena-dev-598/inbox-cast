import { gmailUnixSearchQuery } from "@/lib/day-range";
import { env } from "@/lib/env";
import { createGmailClient } from "@/server/integrations/gmail/client";
import {
  normalizeGmailMessage,
  type NormalizedEmail,
} from "@/server/email/normalize";

export async function fetchGmailEmailsForDate(input: {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: Date | null;
  date: string;
  timeZone: string;
  limit?: number;
}): Promise<NormalizedEmail[]> {
  const limit = Math.min(input.limit ?? env.EMAIL_FETCH_LIMIT, 200);
  const gmail = await createGmailClient({
    accessToken: input.accessToken,
    refreshToken: input.refreshToken,
    tokenExpiresAt: input.tokenExpiresAt,
  });

  const list = await gmail.users.messages.list({
    userId: "me",
    labelIds: ["INBOX"],
    q: gmailUnixSearchQuery(input.date, input.timeZone),
    maxResults: limit,
  });

  const ids = (list.data.messages ?? [])
    .map((message) => message.id)
    .filter((id): id is string => Boolean(id));

  if (ids.length === 0) return [];

  const messages = await Promise.all(
    ids.map(async (id) => {
      const detail = await gmail.users.messages.get({ userId: "me", id, format: "full" });
      return detail.data;
    }),
  );

  return messages.map((msg) => normalizeGmailMessage(msg));
}

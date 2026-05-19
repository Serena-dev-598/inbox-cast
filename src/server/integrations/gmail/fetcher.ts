import { env } from "@/lib/env";
import { isoDateToRange } from "@/lib/utils";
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
  limit?: number;
}): Promise<NormalizedEmail[]> {
  const limit = Math.min(input.limit ?? env.EMAIL_FETCH_LIMIT, 200);
  const gmail = await createGmailClient({
    accessToken: input.accessToken,
    refreshToken: input.refreshToken,
    tokenExpiresAt: input.tokenExpiresAt,
  });

  const { start, end } = isoDateToRange(input.date);
  const afterSec = Math.floor(start.getTime() / 1000);
  const beforeSec = Math.floor(end.getTime() / 1000);

  const list = await gmail.users.messages.list({
    userId: "me",
    labelIds: ["INBOX"],
    q: `after:${afterSec} before:${beforeSec}`,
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

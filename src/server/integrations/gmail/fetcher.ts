import { env } from "@/lib/env";
import { createGmailClient } from "@/server/integrations/gmail/client";
import {
  normalizeGmailMessage,
  type NormalizedEmail,
} from "@/server/email/normalize";

function toGmailDate(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}/${month}/${day}`;
}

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

  const start = new Date(`${input.date}T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error(`Invalid date: ${input.date}`);
  }

  const list = await gmail.users.messages.list({
    userId: "me",
    labelIds: ["INBOX"],
    q: `after:${toGmailDate(start)} before:${toGmailDate(end)}`,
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

import { dayRangeInTimeZone } from "@/lib/day-range";
import { env } from "@/lib/env";
import { graphGet } from "@/server/integrations/outlook/client";
import {
  normalizeOutlookMessage,
  type NormalizedEmail,
} from "@/server/email/normalize";

type GraphMessage = Parameters<typeof normalizeOutlookMessage>[0];

type GraphListResponse = {
  value?: GraphMessage[];
  "@odata.nextLink"?: string;
};

export async function fetchOutlookEmailsForDate(input: {
  accessToken: string;
  date: string;
  timeZone: string;
  limit?: number;
}): Promise<NormalizedEmail[]> {
  const limit = Math.min(input.limit ?? env.EMAIL_FETCH_LIMIT, 200);
  const { start, end } = dayRangeInTimeZone(input.date, input.timeZone);
  const filter = `receivedDateTime ge ${start.toISOString()} and receivedDateTime lt ${end.toISOString()}`;
  const select = [
    "id",
    "subject",
    "bodyPreview",
    "body",
    "from",
    "toRecipients",
    "ccRecipients",
    "sentDateTime",
    "receivedDateTime",
    "internetMessageId",
  ].join(",");

  const query = new URLSearchParams({
    $top: String(limit),
    $orderby: "receivedDateTime desc",
    $select: select,
    $filter: filter,
  });

  const response = await graphGet<GraphListResponse>(
    input.accessToken,
    `/me/mailFolders/inbox/messages?${query.toString()}`,
  );

  const messages = (response.value ?? []).slice(0, limit);
  return messages.map((msg) => normalizeOutlookMessage(msg));
}

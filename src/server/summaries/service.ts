import { Provider } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import { summarizeDay } from "@/server/ai/summarizer";
import type { NormalizedEmail } from "@/server/email/normalize";
import { fetchGmailEmailsForDate } from "@/server/integrations/gmail/fetcher";
import { fetchOutlookEmailsForDate } from "@/server/integrations/outlook/fetcher";
import {
  decryptTokens,
  getConnectedAccount,
} from "@/server/integrations/connected-account.service";
import { normalizeUrgencyScore } from "@/lib/urgency-score";
import { deleteAudioFile, generateSpeech } from "@/server/audio/tts";
import { isValidIanaTimeZone } from "@/lib/timezones";
import { briefingDateToDb } from "@/lib/utils";

type ProviderLabel = "Gmail" | "Outlook";

function providerLabel(provider: Provider): ProviderLabel {
  return provider === Provider.GMAIL ? "Gmail" : "Outlook";
}

export type SummaryResponse = Awaited<ReturnType<typeof persistSummary>>;

async function persistSummary(input: {
  userId: string;
  provider: Provider;
  emailAddress: string;
  date: Date;
  emails: NormalizedEmail[];
  aiResult: Awaited<ReturnType<typeof summarizeDay>>;
}) {
  const { aiResult, emails } = input;

  const summary = await prisma.summary.upsert({
    where: {
      userId_provider_date: {
        userId: input.userId,
        provider: input.provider,
        date: input.date,
      },
    },
    create: {
      userId: input.userId,
      provider: input.provider,
      emailAddress: input.emailAddress,
      date: input.date,
      totalEmails: emails.length,
      urgentCount: aiResult.categoryCounts.urgent,
      opportunityCount: aiResult.categoryCounts.action_required,
      promotionalCount: aiResult.categoryCounts.informational,
      executiveSummary: aiResult.executiveSummary,
      audioScript: aiResult.executiveSummary,
      topSenders: aiResult.topSenders,
      recommendedActions: aiResult.recommendedActions,
      opportunities: aiResult.opportunities,
      urgentItems: aiResult.urgentItems,
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
    },
    update: {
      emailAddress: input.emailAddress,
      totalEmails: emails.length,
      urgentCount: aiResult.categoryCounts.urgent,
      opportunityCount: aiResult.categoryCounts.action_required,
      promotionalCount: aiResult.categoryCounts.informational,
      executiveSummary: aiResult.executiveSummary,
      audioScript: aiResult.executiveSummary,
      topSenders: aiResult.topSenders,
      recommendedActions: aiResult.recommendedActions,
      opportunities: aiResult.opportunities,
      urgentItems: aiResult.urgentItems,
      audioObjectKey: null,
      audioDurationSecs: null,
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
    },
  });

  await prisma.emailInsight.deleteMany({ where: { summaryId: summary.id } });

  if (aiResult.perEmailInsights.length > 0) {
    const emailById = new Map(emails.map((email) => [email.externalMessageId, email]));
    const rows = aiResult.perEmailInsights
      .map((insight) => {
        const email = emailById.get(insight.externalMessageId);
        if (!email) return null;
        return {
          summaryId: summary.id,
          category: insight.category,
          subject: email.subject,
          fromEmail: email.fromEmail,
          fromName: email.fromName ?? null,
          receivedAt: email.receivedAt,
          snippet: email.snippet,
          reason: insight.reason ?? null,
          suggestedAction: insight.suggestedAction ?? null,
          urgencyScore: normalizeUrgencyScore(insight.urgencyScore),
          externalMessageId: email.externalMessageId,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rows.length > 0) {
      await prisma.emailInsight.createMany({ data: rows });
    }
  }

  return prisma.summary.findUniqueOrThrow({
    where: { id: summary.id },
    include: { insights: { orderBy: { urgencyScore: "desc" } } },
  });
}

async function attachBriefingAudio(
  summary: Awaited<ReturnType<typeof persistSummary>>,
) {
  const script = summary.executiveSummary.trim();
  if (!script) {
    if (summary.audioObjectKey) {
      await deleteAudioFile(summary.audioObjectKey);
    }
    return prisma.summary.update({
      where: { id: summary.id },
      data: { audioObjectKey: null, audioDurationSecs: null, audioScript: "" },
      include: { insights: { orderBy: { urgencyScore: "desc" } } },
    });
  }

  const objectKey = `${summary.id}.mp3`;
  await deleteAudioFile(objectKey);

  try {
    const audio = await generateSpeech({
      summaryId: summary.id,
      script,
    });

    return prisma.summary.update({
      where: { id: summary.id },
      data: {
        audioObjectKey: audio.objectKey,
        audioScript: summary.executiveSummary,
        audioDurationSecs: audio.durationSecs,
      },
      include: { insights: { orderBy: { urgencyScore: "desc" } } },
    });
  } catch (error) {
    console.error("[summaries] TTS failed; summary saved without audio:", error);
    return prisma.summary.update({
      where: { id: summary.id },
      data: { audioObjectKey: null, audioDurationSecs: null },
      include: { insights: { orderBy: { urgencyScore: "desc" } } },
    });
  }
}

async function fetchEmails(input: {
  userId: string;
  provider: Provider;
  date: string;
  timeZone: string;
}): Promise<{ account: NonNullable<Awaited<ReturnType<typeof getConnectedAccount>>>; emails: NormalizedEmail[] }> {
  const account = await getConnectedAccount(input.userId, input.provider);
  if (!account) {
    throw new Error(`No active ${providerLabel(input.provider)} connection. Please connect first.`);
  }
  const tokens = decryptTokens(account);

  const emails = input.provider === Provider.GMAIL
    ? await fetchGmailEmailsForDate({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiresAt: account.tokenExpiresAt,
        date: input.date,
        timeZone: input.timeZone,
      })
    : await fetchOutlookEmailsForDate({
        accessToken: tokens.accessToken,
        date: input.date,
        timeZone: input.timeZone,
      });

  return { account, emails };
}

export async function generateDailySummary(input: {
  userId: string;
  provider: Provider;
  date: string;
  timeZone: string;
}) {
  if (!isValidIanaTimeZone(input.timeZone)) {
    throw new Error("Invalid time zone. Use an IANA name such as Asia/Ho_Chi_Minh.");
  }

  const { account, emails } = await fetchEmails(input);
  const start = briefingDateToDb(input.date);

  const aiResult = await summarizeDay({
    date: input.date,
    emailAddress: account.emailAddress,
    provider: providerLabel(input.provider),
    emails,
  });

  const summary = await persistSummary({
    userId: input.userId,
    provider: input.provider,
    emailAddress: account.emailAddress,
    date: start,
    emails,
    aiResult,
  });

  return attachBriefingAudio(summary);
}

export async function getSummary(input: {
  userId: string;
  provider: Provider;
  date: string;
}) {
  const start = briefingDateToDb(input.date);
  return prisma.summary.findUnique({
    where: {
      userId_provider_date: {
        userId: input.userId,
        provider: input.provider,
        date: start,
      },
    },
    include: { insights: { orderBy: { urgencyScore: "desc" } } },
  });
}

export async function generateSummaryAudio(input: {
  userId: string;
  provider: Provider;
  date: string;
}) {
  const summary = await getSummary(input);
  if (!summary) {
    throw new Error("Generate a summary first before requesting audio.");
  }

  if (!summary.executiveSummary.trim()) {
    throw new Error("Summary has no executive summary to narrate.");
  }

  return attachBriefingAudio(summary);
}

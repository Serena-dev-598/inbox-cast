import type { Prisma } from "@prisma/client";

import { calendarDateFromDb } from "@/lib/utils";
import type { SerializedSummary } from "@/types/summary";

type SummaryWithInsights = Prisma.SummaryGetPayload<{
  include: { insights: true };
}>;

export function serializeSummary(summary: SummaryWithInsights): SerializedSummary {
  return {
    id: summary.id,
    provider: summary.provider,
    emailAddress: summary.emailAddress,
    date: calendarDateFromDb(summary.date),
    totalEmails: summary.totalEmails,
    urgentCount: summary.urgentCount,
    opportunityCount: summary.opportunityCount,
    promotionalCount: summary.promotionalCount,
    executiveSummary: summary.executiveSummary,
    audioScript: summary.audioScript,
    topSenders: summary.topSenders as Array<{ sender: string; emailCount: number }>,
    recommendedActions: summary.recommendedActions as string[],
    opportunities: summary.opportunities as Array<{
      externalMessageId?: string;
      subject: string;
      fromEmail: string;
      fromName?: string;
      reason: string;
      suggestedAction: string;
    }>,
    urgentItems: summary.urgentItems as Array<{
      externalMessageId?: string;
      subject: string;
      fromEmail: string;
      fromName?: string;
      reason: string;
      suggestedAction: string;
      urgencyScore: number;
    }>,
    audioObjectKey: summary.audioObjectKey,
    audioDurationSecs: summary.audioDurationSecs,
    audioUrl: summary.audioObjectKey
      ? `/api/audio/${summary.audioObjectKey}?v=${summary.updatedAt.getTime()}`
      : null,
    model: summary.model,
    insights: summary.insights.map((insight) => ({
      id: insight.id,
      category: insight.category,
      subject: insight.subject,
      fromEmail: insight.fromEmail,
      fromName: insight.fromName,
      receivedAt: insight.receivedAt.toISOString(),
      snippet: insight.snippet,
      reason: insight.reason,
      suggestedAction: insight.suggestedAction,
      urgencyScore: insight.urgencyScore,
    })),
    createdAt: summary.createdAt.toISOString(),
    updatedAt: summary.updatedAt.toISOString(),
  };
}

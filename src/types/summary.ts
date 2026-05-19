import type { InsightCategory, Provider } from "@prisma/client";

export type SerializedSummary = {
  id: string;
  provider: Provider;
  emailAddress: string;
  date: string;
  totalEmails: number;
  urgentCount: number;
  opportunityCount: number;
  promotionalCount: number;
  executiveSummary: string;
  audioScript: string;
  topSenders: Array<{ sender: string; emailCount: number }>;
  recommendedActions: string[];
  opportunities: Array<{
    externalMessageId?: string;
    subject: string;
    fromEmail: string;
    fromName?: string;
    reason: string;
    suggestedAction: string;
  }>;
  urgentItems: Array<{
    externalMessageId?: string;
    subject: string;
    fromEmail: string;
    fromName?: string;
    reason: string;
    suggestedAction: string;
    urgencyScore: number;
  }>;
  audioObjectKey: string | null;
  audioDurationSecs: number | null;
  audioUrl: string | null;
  model: string | null;
  insights: Array<{
    id: string;
    category: InsightCategory;
    subject: string;
    fromEmail: string;
    fromName: string | null;
    receivedAt: string;
    snippet: string | null;
    reason: string | null;
    suggestedAction: string | null;
    urgencyScore: number;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type ConnectedAccountSummary = {
  id: string;
  provider: Provider;
  emailAddress: string;
};

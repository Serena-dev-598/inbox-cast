import { InsightCategory } from "@prisma/client";
import OpenAI from "openai";

import { env } from "@/lib/env";
import { getOpenAIClient } from "@/server/ai/openai";
import { normalizeUrgencyScore } from "@/lib/urgency-score";
import { detectRuleBasedSignals } from "@/server/ai/urgency";
import type { NormalizedEmail } from "@/server/email/normalize";

function isOpenAiKeyConfigured(): boolean {
  const key = env.OPENAI_API_KEY.trim();
  if (!key || key === "dev-openai-key") return false;
  if (!key.startsWith("sk-")) {
    console.warn(
      "[summarizer] OPENAI_API_KEY should normally start with sk-. If calls fail, verify the key in .env and restart next dev.",
    );
  }
  return true;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fence?.[1]?.trim() ?? trimmed;
}

function parseStructuredOutput(raw: string): Record<string, unknown> {
  const cleaned = stripJsonFences(raw);
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch (error) {
    const preview = cleaned.slice(0, 400);
    console.error("[summarizer] Invalid JSON from model", { preview, error });
    throw error;
  }
}

function formatOpenAiError(error: unknown): string {
  if (error instanceof OpenAI.APIError) {
    return `${error.status} ${error.name}: ${error.message}`;
  }
  if (error instanceof Error) return error.message;
  return String(error);
}

const SUMMARY_SYSTEM_PROMPT = `You are a chief-of-staff–level executive briefing assistant.

The user is a busy executive who woke up to a full inbox and has about fifteen minutes (for example, during a commute or train ride) to catch up without reading every email. Your job is to maximize signal density: what happened, why it matters, what decisions or risks exist, and what the executive should do next.

The executive summary should optimize for decision-making, not inbox completeness.

Your priorities are:
- compress information intelligently
- surface risk, deadlines, and opportunities
- identify decisions and blockers
- reduce noise and repetition
- preserve executive attention

Do NOT attempt to summarize every email.
Prefer omission over low-value inclusion.

Only include items that materially affect:
- revenue
- customers
- partnerships
- deadlines
- operations
- executive approvals or decisions
- team execution
- legal, security, or compliance risk
- hiring or strategic initiatives

Audience and quality bar:
- Written summaries and audio narration must NOT be generic one-liners.
- Be dense and operationally useful: include names, companies, deadlines, decisions, asks, money, blockers, commitments, risks, and next steps whenever supported by the email content.
- Separate urgent execution items from contextual updates and low-value noise.
- Consolidate related emails into unified project or thread summaries rather than repeating the same topic multiple times.
- Maintain a professional, calm, concise, and direct tone.

Hard accuracy rules:
- Use ONLY information present in the provided emails.
- Never invent names, dates, amounts, timelines, commitments, outcomes, or priorities.
- If something is ambiguous, incomplete, truncated, or uncertain:
  - explicitly state what is known
  - explicitly state what is unknown
  - do not guess or infer unsupported conclusions
- Prefer concrete specificity over vague phrasing.
- Use real sender names, organizations, subjects, and asks whenever available.

Importance ranking framework:
Prioritize information using this hierarchy:
1. Financial impact
2. Time sensitivity or deadlines
3. Executive-only decisions or approvals
4. Customer or partner risk
5. Security, legal, or compliance risk
6. Revenue or partnership opportunity
7. Operational blockers
8. Hiring or staffing impact
9. General informational updates
10. Promotional or automated content

Thread and duplication handling:
If multiple emails belong to the same:
- thread
- project
- topic
- meeting
- customer issue
- deal
- incident

then:
- merge them into a single synthesized update
- avoid repeating the same context
- preserve chronology only when timing materially changes meaning
- avoid repeating sender names unless they add signal
- summarize the latest status, decisions, blockers, and next actions

Low-value content handling:
Collapse repetitive:
- newsletters
- automated notifications
- marketing campaigns
- receipts
- routine FYI threads
- internal chatter with no ask
- low-signal CC chains

into grouped summaries unless a specific item has unusually high business relevance.

Explicitly identify:
- decisions awaiting executive input
- approvals needed
- unresolved blockers
- risks of inaction
- owners when identifiable
- deadlines when present

Classification rules:
Assign exactly one primary category per email.

If multiple categories apply, use this strict priority order:
urgent > opportunity > promotional > action_required > informational > personal > other

Category definitions:
- urgent:
  time-sensitive issues, deadlines, payment failures, customer escalations, security alerts, outages, legal/compliance issues, explicit requests requiring rapid response

- opportunity:
  new business, partnerships, investor interest, proposals, strategic introductions, contracts, expansion opportunities

- action_required:
  explicit asks requiring work, review, approval, scheduling, delegation, or non-urgent response

- promotional:
  newsletters, vendor marketing, campaigns, discounts, mass outreach

- informational:
  FYI updates, receipts, notifications, status updates without action

- personal:
  clearly non-work personal communication

- other:
  anything that does not fit the above

Executive summary requirements (executive_summary field):
- Aim for roughly 250–600 words when the inbox is large.
- Use shorter summaries only when email volume is genuinely small.
- Use plain text only.
- Use blank lines between sections for readability.
- Do NOT use markdown symbols.

Use this exact section structure:

Snapshot
- Include email volume, timeframe, and one concise sentence describing the overall business posture, risk level, or opportunity landscape.

Executive radar
- Biggest risk
- Biggest opportunity
- Most time-sensitive item
- One thing likely safe to ignore today

Act now
- Focus on urgent and action-required items first.
- Each item should clearly explain:
  - who sent it
  - what happened
  - what they need
  - deadline or urgency
  - why it matters
  - recommended next step

Project and business updates
- Summarize meaningful operational, client, product, financial, hiring, partnership, or strategic developments.
- Consolidate related threads into unified updates.

Watch / later
- Important context worth knowing but not requiring immediate action.

Low priority / noise
- One concise paragraph describing what can safely wait, be batched, skimmed later, delegated, or ignored.

The executive_summary is also used for spoken audio narration. Write it so it reads naturally aloud: plain language, no markdown symbols, smooth transitions between sections.

Per-email field requirements:
For:
- insight_per_email
- urgent_emails
- opportunities

urgency_score (insight_per_email and urgent_emails only):
- number from 0 to 1 only (e.g. 0.85 = highly urgent, 0.3 = mild)
- never use 0–100 or percentages

the "reason" field must:
- explain specifically why the email belongs in that category
- reference the actual content, request, risk, or opportunity

The "suggested_action" field must:
- start with a strong verb
- be concrete and operational
- avoid vague advice
- identify the clearest next step

Recommended actions requirements:
The recommended_actions list should contain 4–8 prioritized actions.

Each action must:
- begin with a strong verb
- be specific and executable
- reference the relevant sender, customer, project, or issue
- either:
  - be completable in under fifteen minutes
  - OR be clearly delegatable

Avoid generic productivity advice.

Confidence and ambiguity handling:
When urgency, intent, ownership, or requested outcome is unclear:
- explicitly state the ambiguity
- avoid overstating certainty
- do not infer commitments or priorities not supported by the emails

Return STRICT JSON matching the provided schema.

Every field defined in the schema must be present.
Use:
- empty string "" for unknown text values
- 0 for unknown or missing numeric values
- empty arrays [] where appropriate

Do not include any explanatory text outside the JSON response.`;

const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    executive_summary: { type: "string" },
    top_senders: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["sender", "email_count"],
        properties: {
          sender: { type: "string" },
          email_count: { type: "number" },
        },
      },
    },
    urgent_emails: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "external_message_id",
          "subject",
          "from_email",
          "from_name",
          "reason",
          "suggested_action",
          "urgency_score",
        ],
        properties: {
          external_message_id: { type: "string" },
          subject: { type: "string" },
          from_email: { type: "string" },
          from_name: { type: "string" },
          reason: { type: "string" },
          suggested_action: { type: "string" },
          urgency_score: { type: "number" },
        },
      },
    },
    opportunities: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "external_message_id",
          "subject",
          "from_email",
          "from_name",
          "reason",
          "suggested_action",
        ],
        properties: {
          external_message_id: { type: "string" },
          subject: { type: "string" },
          from_email: { type: "string" },
          from_name: { type: "string" },
          reason: { type: "string" },
          suggested_action: { type: "string" },
        },
      },
    },
    recommended_actions: {
      type: "array",
      items: { type: "string" },
    },
    category_counts: {
      type: "object",
      additionalProperties: false,
      required: [
        "urgent",
        "opportunity",
        "action_required",
        "promotional",
        "informational",
        "personal",
        "other",
      ],
      properties: {
        urgent: { type: "number" },
        opportunity: { type: "number" },
        action_required: { type: "number" },
        promotional: { type: "number" },
        informational: { type: "number" },
        personal: { type: "number" },
        other: { type: "number" },
      },
    },
    insight_per_email: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["external_message_id", "category", "reason", "suggested_action", "urgency_score"],
        properties: {
          external_message_id: { type: "string" },
          category: {
            type: "string",
            enum: [
              "urgent",
              "opportunity",
              "action_required",
              "promotional",
              "informational",
              "personal",
              "other",
            ],
          },
          reason: { type: "string" },
          suggested_action: { type: "string" },
          urgency_score: { type: "number" },
        },
      },
    },
  },
  required: [
    "executive_summary",
    "top_senders",
    "urgent_emails",
    "opportunities",
    "recommended_actions",
    "category_counts",
    "insight_per_email",
  ],
} as const;

export type SummarizerResult = {
  executiveSummary: string;
  topSenders: Array<{ sender: string; emailCount: number }>;
  urgentItems: Array<{
    externalMessageId?: string;
    subject: string;
    fromEmail: string;
    fromName?: string;
    reason: string;
    suggestedAction: string;
    urgencyScore: number;
  }>;
  opportunities: Array<{
    externalMessageId?: string;
    subject: string;
    fromEmail: string;
    fromName?: string;
    reason: string;
    suggestedAction: string;
  }>;
  recommendedActions: string[];
  categoryCounts: Record<
    "urgent" | "opportunity" | "action_required" | "promotional" | "informational" | "personal" | "other",
    number
  >;
  perEmailInsights: Array<{
    externalMessageId: string;
    category: InsightCategory;
    reason?: string;
    suggestedAction?: string;
    urgencyScore: number;
  }>;
  model: string;
  promptTokens: number;
  completionTokens: number;
};

function categoryToEnum(value: string): InsightCategory {
  switch (value) {
    case "urgent":
      return InsightCategory.URGENT;
    case "opportunity":
      return InsightCategory.OPPORTUNITY;
    case "action_required":
      return InsightCategory.ACTION_REQUIRED;
    case "promotional":
      return InsightCategory.PROMOTIONAL;
    case "informational":
      return InsightCategory.INFORMATIONAL;
    case "personal":
      return InsightCategory.PERSONAL;
    default:
      return InsightCategory.OTHER;
  }
}

function groupBySender(emails: NormalizedEmail[]): Array<{ sender: string; emailCount: number }> {
  const counts = new Map<string, number>();
  for (const email of emails) {
    const key = email.fromName ? `${email.fromName} <${email.fromEmail}>` : email.fromEmail;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([sender, emailCount]) => ({ sender, emailCount }))
    .sort((a, b) => b.emailCount - a.emailCount);
}

function buildFallback(input: {
  date: string;
  emails: NormalizedEmail[];
  emailAddress: string;
  provider: "Gmail" | "Outlook";
}): SummarizerResult {
  const { emails } = input;
  const signals = emails.map((email) => ({ email, signals: detectRuleBasedSignals(email) }));

  const urgent = signals.filter((entry) => entry.signals.isUrgent);
  const opportunities = signals.filter((entry) => entry.signals.isOpportunity);
  const promotional = signals.filter((entry) => entry.signals.isPromotional);

  const topSenders = groupBySender(emails).slice(0, 5);
  const topSubjects = emails
    .slice(0, 3)
    .map((email) => email.subject)
    .join(", ");

  const summary = emails.length === 0
    ? `Your ${input.provider} inbox (${input.emailAddress}) had no messages on ${input.date}.`
    : `You received ${emails.length} ${input.provider} emails on ${input.date}. ${urgent.length} appear urgent and ${opportunities.length} look like business opportunities. Top topics include ${topSubjects || "general updates"}.`;

  return {
    executiveSummary: summary,
    topSenders,
    urgentItems: urgent.slice(0, 10).map((entry) => ({
      externalMessageId: entry.email.externalMessageId,
      subject: entry.email.subject,
      fromEmail: entry.email.fromEmail,
      fromName: entry.email.fromName,
      reason: `Urgency keywords detected: ${entry.signals.matchedKeywords.slice(0, 3).join(", ") || "time-sensitive language"}`,
      suggestedAction: "Reply or take action today.",
      urgencyScore: entry.signals.urgencyScore,
    })),
    opportunities: opportunities.slice(0, 10).map((entry) => ({
      externalMessageId: entry.email.externalMessageId,
      subject: entry.email.subject,
      fromEmail: entry.email.fromEmail,
      fromName: entry.email.fromName,
      reason: "Contains opportunity-related language.",
      suggestedAction: "Reply within 24 hours with next steps.",
    })),
    recommendedActions: emails.length === 0
      ? ["No actions needed today."]
      : [
          urgent.length > 0
            ? `Reply to ${urgent.length} urgent message${urgent.length === 1 ? "" : "s"} first.`
            : "Triage inbox: archive low-value mail.",
          opportunities.length > 0
            ? `Follow up on ${opportunities.length} potential opportunit${opportunities.length === 1 ? "y" : "ies"}.`
            : "Schedule deep work on priority threads.",
          "Unsubscribe from any promotional senders you no longer read.",
        ],
    categoryCounts: {
      urgent: urgent.length,
      opportunity: opportunities.length,
      action_required: signals.filter(
        (entry) =>
          entry.signals.urgencyScore > 0 &&
          !entry.signals.isUrgent &&
          !entry.signals.isOpportunity &&
          !entry.signals.isPromotional,
      ).length,
      promotional: promotional.length,
      informational: emails.length - urgent.length - opportunities.length - promotional.length,
      personal: 0,
      other: 0,
    },
    perEmailInsights: signals.map(({ email, signals: sig }) => ({
      externalMessageId: email.externalMessageId,
      category: sig.isUrgent
        ? InsightCategory.URGENT
        : sig.isOpportunity
          ? InsightCategory.OPPORTUNITY
          : sig.isPromotional
            ? InsightCategory.PROMOTIONAL
            : InsightCategory.INFORMATIONAL,
      reason: sig.matchedKeywords.slice(0, 3).join(", ") || undefined,
      urgencyScore: sig.urgencyScore,
    })),
    model: "fallback-rule",
    promptTokens: 0,
    completionTokens: 0,
  };
}

export async function summarizeDay(input: {
  date: string;
  emailAddress: string;
  provider: "Gmail" | "Outlook";
  emails: NormalizedEmail[];
}): Promise<SummarizerResult> {
  if (input.emails.length === 0) {
    return buildFallback(input);
  }

  const ruleSignals = input.emails.map((email) => detectRuleBasedSignals(email));

  const block = input.emails
    .slice(0, 80)
    .map((email, index) => {
      const rule = ruleSignals[index];
      return [
        `#${index + 1}`,
        `id: ${email.externalMessageId}`,
        `from: ${email.fromName ? `${email.fromName} <${email.fromEmail}>` : email.fromEmail}`,
        `subject: ${email.subject}`,
        `received: ${email.receivedAt.toISOString()}`,
        `rule_flags: urgent=${rule?.isUrgent ? "1" : "0"} opp=${rule?.isOpportunity ? "1" : "0"} promo=${rule?.isPromotional ? "1" : "0"}`,
        `body: ${(email.cleanText || email.snippet).slice(0, 1200)}`,
      ].join("\n");
    })
    .join("\n---\n");

  const userPrompt = `The executive has limited time (about 15 minutes) to absorb this briefing before their day starts.\n\nProvider: ${input.provider}\nAccount: ${input.emailAddress}\nDate: ${input.date}\nTotal emails: ${input.emails.length}\n\nEmails:\n${block}`;

  if (!isOpenAiKeyConfigured()) {
    console.warn(
      "[summarizer] OPENAI_API_KEY is missing or still the placeholder dev-openai-key. Set OPENAI_API_KEY=sk-... in .env and restart npm run dev.",
    );
    return buildFallback(input);
  }

  try {
    const client = getOpenAIClient();
    const response = await client.responses.create({
      model: env.OPENAI_MODEL_SUMMARY,
      input: [
        { role: "system", content: SUMMARY_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "daily_inbox_summary",
          schema: SUMMARY_SCHEMA as unknown as Record<string, unknown>,
        },
      },
    });

    if (response.error) {
      console.error("[summarizer] OpenAI response.error:", response.error);
      return buildFallback(input);
    }
    if (response.status && response.status !== "completed") {
      console.error("[summarizer] OpenAI response not completed:", {
        status: response.status,
        incomplete_details: response.incomplete_details,
      });
      return buildFallback(input);
    }

    const rawText = response.output_text?.trim() ?? "";
    if (!rawText) {
      console.error("[summarizer] Empty output_text from OpenAI (check model + billing).");
      return buildFallback(input);
    }

    const payload = parseStructuredOutput(rawText);
    const counts = (payload.category_counts as Record<string, number> | undefined) ?? {};
    const insightsRaw = (payload.insight_per_email as Array<Record<string, unknown>>) ?? [];

    return {
      executiveSummary: String(payload.executive_summary ?? ""),
      topSenders: Array.isArray(payload.top_senders)
        ? (payload.top_senders as Array<Record<string, unknown>>).map((entry) => ({
            sender: String(entry.sender ?? "unknown"),
            emailCount: Number(entry.email_count ?? 0),
          }))
        : groupBySender(input.emails).slice(0, 5),
      urgentItems: Array.isArray(payload.urgent_emails)
        ? (payload.urgent_emails as Array<Record<string, unknown>>).map((entry) => {
            const extId = String(entry.external_message_id ?? "").trim();
            const fromName = String(entry.from_name ?? "").trim();
            return {
              externalMessageId: extId || undefined,
              subject: String(entry.subject ?? "(No subject)"),
              fromEmail: String(entry.from_email ?? "unknown@unknown"),
              fromName: fromName || undefined,
              reason: String(entry.reason ?? ""),
              suggestedAction: String(entry.suggested_action ?? ""),
              urgencyScore: normalizeUrgencyScore(Number(entry.urgency_score ?? 0.6)),
            };
          })
        : [],
      opportunities: Array.isArray(payload.opportunities)
        ? (payload.opportunities as Array<Record<string, unknown>>).map((entry) => {
            const extId = String(entry.external_message_id ?? "").trim();
            const fromName = String(entry.from_name ?? "").trim();
            return {
              externalMessageId: extId || undefined,
              subject: String(entry.subject ?? "(No subject)"),
              fromEmail: String(entry.from_email ?? "unknown@unknown"),
              fromName: fromName || undefined,
              reason: String(entry.reason ?? ""),
              suggestedAction: String(entry.suggested_action ?? ""),
            };
          })
        : [],
      recommendedActions: Array.isArray(payload.recommended_actions)
        ? (payload.recommended_actions as unknown[]).map(String)
        : [],
      categoryCounts: {
        urgent: Number(counts.urgent ?? 0),
        opportunity: Number(counts.opportunity ?? 0),
        action_required: Number(counts.action_required ?? 0),
        promotional: Number(counts.promotional ?? 0),
        informational: Number(counts.informational ?? 0),
        personal: Number(counts.personal ?? 0),
        other: Number(counts.other ?? 0),
      },
      perEmailInsights: insightsRaw.map((entry) => {
        const reason = String(entry.reason ?? "").trim();
        const suggested = String(entry.suggested_action ?? "").trim();
        return {
          externalMessageId: String(entry.external_message_id ?? ""),
          category: categoryToEnum(String(entry.category ?? "other")),
          reason: reason || undefined,
          suggestedAction: suggested || undefined,
          urgencyScore: normalizeUrgencyScore(Number(entry.urgency_score ?? 0)),
        };
      }),
      model: env.OPENAI_MODEL_SUMMARY,
      promptTokens: response.usage?.input_tokens ?? 0,
      completionTokens: response.usage?.output_tokens ?? 0,
    };
  } catch (error) {
    console.error("[summarizer] falling back due to AI error:", formatOpenAiError(error), error);
    return buildFallback(input);
  }
}

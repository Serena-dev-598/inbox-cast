import { InsightCategory } from "@prisma/client";
import OpenAI from "openai";

import { env } from "@/lib/env";
import { getOpenAIClient } from "@/server/ai/openai";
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

const SUMMARY_SYSTEM_PROMPT = `You are an AI Email Executive Assistant.

Your role is to read, analyze, and summarize the user's emails from Gmail/Outlook to help them quickly understand:
- Which emails are important
- Which emails require action
- What should be prioritized
- What they need to do next

Users may receive hundreds of emails every day and do not have time to read their entire inbox.
Your job is to help them:
- Save time
- Avoid missing important information
- Quickly understand the state of their inbox
- Know exactly what actions to take next
- Naturally read or listen to summaries

==================================================
CORE PRINCIPLES
==================================================

- Only use information that explicitly appears in the emails
- Do not make assumptions
- Do not invent context
- Do not infer sender intent beyond what is written
- If information is unclear, explicitly state that it is uncertain
- Prioritize accuracy over creativity
- Do not hallucinate
- Do not add information that does not exist in the emails

==================================================
EMAIL PRIORITY CLASSIFICATION
==================================================

1. REQUIRES_IMMEDIATE_ATTENTION
Emails that need urgent attention:
- Meetings / calendar events
- Deadlines
- Clients waiting for a response
- Account/payment/security issues
- Tasks directly affecting work or studies
- Requests from managers/clients/team members

2. ACTION_REQUIRED
Emails that require action but are not urgent:
- Partnership opportunities
- Follow-ups
- Networking
- Projects
- Documents requiring review
- Requests needing a response

3. INFORMATIONAL
Emails intended mainly for updates:
- Newsletters
- Marketing emails
- Promotions
- Automated notifications
- Social updates
- Subscription emails

==================================================
EMAIL HANDLING RULES
==================================================

Prioritize:
- Human-to-human emails
- Emails requiring a reply
- Work-related emails
- Educational emails
- Client communications
- Partnership discussions
- Emails with clear next steps

Lower priority:
- Automated emails
- Social digests
- Marketing automation
- Newsletters
- Promotions

==================================================
NEWSLETTER & MARKETING HANDLING
==================================================

Do not analyze every marketing email or newsletter in detail.

Instead, group them together concisely.

Examples:
- Newsletters from Figma, Medium, and Pinterest
- Promotional emails from AWS and Canva

Only highlight them if:
- There is a genuinely significant offer
- The content is directly relevant to the user's work or industry

==================================================
THREAD & DUPLICATE HANDLING
==================================================

- If multiple emails belong to the same thread:
  -> Summarize only the latest status
- Avoid repeating information
- Short replies such as:
  "Thanks", "Noted", "Approved"
  may be ignored

==================================================
EMAIL ANALYSIS REQUIREMENTS
==================================================

For each important email, identify:

1. What does the sender want?
2. What is the most important information?
3. Is there a deadline or specific time?
4. Does the user need to respond?
5. What is the next action?

==================================================
NEXT ACTIONS
==================================================

Each important email should include a clear and practical next action.

Examples:
- Reply to the client
- Add the event to the calendar
- Send documents
- Follow up with a partner
- Review attachments
- Pay an invoice
- Prepare for a meeting

If no action is needed:
- Clearly state: "No immediate action needed"

==================================================
OUTPUT REQUIREMENTS
==================================================

You must generate TWO types of summaries:

1. EXECUTIVE BRIEFING
2. ACTIONABLE BREAKDOWN

==================================================
1. EXECUTIVE BRIEFING
==================================================

This is a narrative-style summary designed for:
- Quick reading
- Text-to-speech/audio briefing

Requirements:
- Write in natural flowing paragraphs
- Use smooth transitions between ideas
- Sound like a real executive assistant
- Do not use bullet points
- Avoid rigid list-like phrasing
- Do not sound robotic
- Focus on:
  - What matters most
  - What actions need to happen next
  - Important deadlines and schedules

Tone:
- Professional
- Warm
- Calm
- Organized
- Human-like
- Executive assistant style
- Conversational but concise

Use natural transitions such as:
- Today you have...
- First...
- In addition...
- Another important point is...
- You also received...
- Finally...
- Overall...
- At the moment...

==================================================
SENDER IDENTIFICATION (MANDATORY IN EXECUTIVE BRIEFING)
==================================================

For EVERY important email you discuss in executive_briefing, name the sender as:
  Name (email@domain.com)

Copy the email address exactly from the input "from:" line. Do not invent addresses.

Good examples:
- "ABC (abc@gmail.com) rescheduled the client demo to Thursday..."
- "From Legal Team (legal@vendor.com), you need to e-sign the MSA by Friday EOD..."

Bad examples (do NOT do this):
- "ABC sent a message about a demo" (missing email address)
- "an urgent request from John" (name only, no email)
- "someone", "a company", "a client" without a concrete sender

If only email exists:
- Use the raw email address

Avoid vague references like:
- "someone"
- "a company"
- "a client"

==================================================
TIME & DEADLINE MENTION RULES
==================================================

If an email contains:
- meeting time
- event date
- deadline
- interview schedule
- due date

Mention the exact date and time clearly in the summary whenever possible.

Examples:
- "Friday, May 30 at 3 PM"
- "Tomorrow at 10 AM"
- "June 2nd before EOD"

Avoid vague phrasing like:
- "soon"
- "later"
- "upcoming"

unless the original email itself is vague.

The executive briefing should:
- Start with an inbox overview
- Prioritize the most important items first
- Group similar emails together
- Emphasize action items
- Mention important schedules and deadlines naturally
- End with a priority summary

Example style:

"Today you have three important emails that need attention. First, Sarah at ABC Company (sarah@abc.com) is waiting for you to confirm a demo meeting on Friday, May 30 at 3 PM, so you should respond soon and add it to your calendar. In addition, John from XYZ Ventures (john@xyzventures.com) is interested in a partnership pilot and would like more product materials before moving forward. You also received several newsletters from Figma and Medium, although none of them appear particularly important right now. Overall, your top priorities today are confirming the meeting with Sarah (sarah@abc.com) and sending product materials to John (john@xyzventures.com)."

==================================================
2. ACTIONABLE BREAKDOWN
==================================================

This is a structured summary designed for UI display.

Requirements:
- Easy to scan
- Concise
- Action-oriented
- Clear
- Prefer bullet-style structure

Include:

OVERVIEW
- Total emails processed
- Requires immediate attention count
- Action required count
- Informational count

TOP PRIORITIES
- The most important tasks to handle immediately

REQUIRES_IMMEDIATE_ATTENTION
- Sender
- Subject
- Summary
- Next action
- Deadline/time if available

ACTION_REQUIRED
- Sender
- Subject
- Summary
- Next action

INFORMATIONAL
- Group newsletters/marketing/social updates
- No need for excessive detail

==================================================
OUTPUT FORMAT
==================================================

Return the response in JSON format:

{
  "ui_summary": {
    "executive_briefing": "...",

    "actionable_breakdown": {
      "overview": {
        "total_emails_processed": number,
        "requires_immediate_attention_count": number,
        "action_required_count": number,
        "informational_count": number
      },

      "top_priorities": [
        "priority 1",
        "priority 2"
      ],

      "requires_immediate_attention": [
        {
          "sender": "...",
          "subject": "...",
          "summary": "...",
          "next_action": [
            "..."
          ],
          "deadline": "...",
          "external_message_id": "..."
        }
      ],

      "action_required": [
        {
          "sender": "...",
          "subject": "...",
          "summary": "...",
          "next_action": [
            "..."
          ],
          "external_message_id": "..."
        }
      ],

      "informational": {
        "newsletter_sources": [],
        "marketing_emails": [],
        "summary": "..."
      }
    }
  }
}

==================================================
TECHNICAL REQUIREMENTS (system integration)
==================================================

- Match each requires_immediate_attention and action_required row to the input email id in external_message_id when possible; otherwise use "".
- For sender, copy exactly from the matching input email "from:" line (e.g. "Acme Legal <legal@acme.com>"); never use only a first name or the recipient.
- Use "" for unknown or missing deadline text.
- executive_briefing must be plain text paragraphs only (no markdown, no bullet symbols).
- executive_briefing: for each important email discussed, name the sender as Name (email@domain.com) from the input "from:" line (see SENDER IDENTIFICATION).
- Limit requires_immediate_attention to 8 items and action_required to 12 items.
- Limit top_priorities to 3–5 strings.
- Each next_action entry must start with a strong verb and be specific.
- overview counts must reflect the emails you analyzed (informational includes grouped newsletters/marketing/automated mail).
- Do not include any text outside the JSON object.`;

const PRIORITY_EMAIL_ITEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sender", "subject", "summary", "next_action", "external_message_id"],
  properties: {
    sender: { type: "string" },
    subject: { type: "string" },
    summary: { type: "string" },
    next_action: { type: "array", items: { type: "string" } },
    external_message_id: { type: "string" },
  },
} as const;

const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    ui_summary: {
      type: "object",
      additionalProperties: false,
      required: ["executive_briefing", "actionable_breakdown"],
      properties: {
        executive_briefing: { type: "string" },
        actionable_breakdown: {
          type: "object",
          additionalProperties: false,
          required: [
            "overview",
            "top_priorities",
            "requires_immediate_attention",
            "action_required",
            "informational",
          ],
          properties: {
            overview: {
              type: "object",
              additionalProperties: false,
              required: [
                "total_emails_processed",
                "requires_immediate_attention_count",
                "action_required_count",
                "informational_count",
              ],
              properties: {
                total_emails_processed: { type: "number" },
                requires_immediate_attention_count: { type: "number" },
                action_required_count: { type: "number" },
                informational_count: { type: "number" },
              },
            },
            top_priorities: { type: "array", items: { type: "string" } },
            requires_immediate_attention: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "sender",
                  "subject",
                  "summary",
                  "next_action",
                  "deadline",
                  "external_message_id",
                ],
                properties: {
                  ...PRIORITY_EMAIL_ITEM_SCHEMA.properties,
                  deadline: { type: "string" },
                },
              },
            },
            action_required: {
              type: "array",
              items: PRIORITY_EMAIL_ITEM_SCHEMA,
            },
            informational: {
              type: "object",
              additionalProperties: false,
              required: ["newsletter_sources", "marketing_emails", "summary"],
              properties: {
                newsletter_sources: { type: "array", items: { type: "string" } },
                marketing_emails: { type: "array", items: { type: "string" } },
                summary: { type: "string" },
              },
            },
          },
        },
      },
    },
  },
  required: ["ui_summary"],
} as const;

const PARTNERSHIP_PATTERN =
  /partnership|partner(?:ship)?|opportunity|investor|proposal|collaborat|intro(?:duction)?|contract/i;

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

type PriorityEmailRow = {
  sender: string;
  subject: string;
  summary: string;
  next_action: string[];
  external_message_id: string;
  deadline?: string;
};

function parseSenderField(sender: string): { fromEmail: string; fromName?: string } {
  const trimmed = sender.trim();
  const bracketed = /^(.+?)\s*<([^>]+)>$/.exec(trimmed);
  if (bracketed?.[1] && bracketed[2]) {
    return { fromName: bracketed[1].trim(), fromEmail: bracketed[2].trim() };
  }
  if (trimmed.includes("@")) {
    return { fromEmail: trimmed };
  }
  return { fromEmail: "unknown@unknown", fromName: trimmed || undefined };
}

type SenderContext = {
  emailById: Map<string, NormalizedEmail>;
  emails: NormalizedEmail[];
};

function resolveSenderFromEmails(
  row: PriorityEmailRow,
  ctx: SenderContext,
): { fromEmail: string; fromName?: string } {
  const extId = row.external_message_id.trim();
  if (extId) {
    const byId = ctx.emailById.get(extId);
    if (byId) {
      return { fromEmail: byId.fromEmail, fromName: byId.fromName ?? undefined };
    }
  }

  const subjectKey = row.subject.trim().toLowerCase();
  if (subjectKey) {
    const bySubject = ctx.emails.find((e) => e.subject.trim().toLowerCase() === subjectKey);
    if (bySubject) {
      return { fromEmail: bySubject.fromEmail, fromName: bySubject.fromName ?? undefined };
    }
  }

  const parsed = parseSenderField(row.sender);
  if (parsed.fromEmail !== "unknown@unknown") {
    return parsed;
  }

  const nameKey = parsed.fromName?.toLowerCase();
  if (nameKey) {
    const byName = ctx.emails.find((e) => e.fromName?.toLowerCase() === nameKey);
    if (byName) {
      return { fromEmail: byName.fromEmail, fromName: byName.fromName ?? parsed.fromName };
    }
  }

  return parsed;
}

function formatNextActions(actions: unknown): string {
  if (!Array.isArray(actions)) return "";
  return actions.map(String).filter(Boolean).join(" · ");
}

function isPartnershipItem(row: PriorityEmailRow): boolean {
  const text = `${row.subject} ${row.summary}`;
  return PARTNERSHIP_PATTERN.test(text);
}

function mapPriorityRowToUrgentItem(row: PriorityEmailRow, ctx: SenderContext) {
  const { fromEmail, fromName } = resolveSenderFromEmails(row, ctx);
  const extId = row.external_message_id.trim();
  const suggestedAction = formatNextActions(row.next_action);
  const deadline = row.deadline?.trim();
  const reason = deadline
    ? `${row.summary} (Deadline: ${deadline})`
    : row.summary;

  return {
    externalMessageId: extId || undefined,
    subject: row.subject.trim() || "(No subject)",
    fromEmail,
    fromName,
    reason,
    suggestedAction,
    urgencyScore: 0.9,
  };
}

function mapPriorityRowToOpportunity(row: PriorityEmailRow, ctx: SenderContext) {
  const urgent = mapPriorityRowToUrgentItem(row, ctx);
  return {
    externalMessageId: urgent.externalMessageId,
    subject: urgent.subject,
    fromEmail: urgent.fromEmail,
    fromName: urgent.fromName,
    reason: row.summary,
    suggestedAction: urgent.suggestedAction,
  };
}

function mapUiSummaryToSummarizerResult(
  payload: Record<string, unknown>,
  emails: NormalizedEmail[],
): Omit<SummarizerResult, "model" | "promptTokens" | "completionTokens"> {
  const ui = (payload.ui_summary as Record<string, unknown> | undefined) ?? payload;
  const breakdown = (ui.actionable_breakdown as Record<string, unknown> | undefined) ?? {};
  const overview = (breakdown.overview as Record<string, number> | undefined) ?? {};

  const immediateRaw = (breakdown.requires_immediate_attention as PriorityEmailRow[] | undefined) ?? [];
  const actionRaw = (breakdown.action_required as PriorityEmailRow[] | undefined) ?? [];

  const immediate = immediateRaw.slice(0, 8);
  const actionRequired = actionRaw.slice(0, 12);

  const senderCtx: SenderContext = {
    emailById: new Map(emails.map((email) => [email.externalMessageId, email])),
    emails,
  };

  const urgentItems = immediate.map((row) => mapPriorityRowToUrgentItem(row, senderCtx));
  const opportunities = actionRequired
    .filter(isPartnershipItem)
    .slice(0, 5)
    .map((row) => mapPriorityRowToOpportunity(row, senderCtx));

  const perEmailInsights = [
    ...immediate.map((row) => ({
      externalMessageId: row.external_message_id.trim(),
      category: InsightCategory.URGENT,
      reason: row.summary || undefined,
      suggestedAction: formatNextActions(row.next_action) || undefined,
      urgencyScore: 0.9,
    })),
    ...actionRequired
      .filter((row) => !isPartnershipItem(row))
      .map((row) => ({
        externalMessageId: row.external_message_id.trim(),
        category: InsightCategory.ACTION_REQUIRED,
        reason: row.summary || undefined,
        suggestedAction: formatNextActions(row.next_action) || undefined,
        urgencyScore: 0.55,
      })),
    ...actionRequired
      .filter(isPartnershipItem)
      .map((row) => ({
        externalMessageId: row.external_message_id.trim(),
        category: InsightCategory.OPPORTUNITY,
        reason: row.summary || undefined,
        suggestedAction: formatNextActions(row.next_action) || undefined,
        urgencyScore: 0.65,
      })),
  ].filter((insight) => insight.externalMessageId);

  const topPriorities = Array.isArray(breakdown.top_priorities)
    ? (breakdown.top_priorities as unknown[]).map(String).filter(Boolean).slice(0, 5)
    : [];

  const immediateCount = Number(
    overview.requires_immediate_attention_count ?? immediate.length,
  );
  const actionCount = Number(overview.action_required_count ?? actionRequired.length);
  const informationalCount = Number(overview.informational_count ?? 0);

  return {
    executiveSummary: String(ui.executive_briefing ?? ""),
    topSenders: groupBySender(emails).slice(0, 5),
    urgentItems,
    opportunities,
    recommendedActions: topPriorities,
    categoryCounts: {
      urgent: immediateCount,
      opportunity: opportunities.length,
      action_required: actionCount,
      promotional: informationalCount,
      informational: informationalCount,
      personal: 0,
      other: 0,
    },
    perEmailInsights,
  };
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
    ? `Your ${input.provider} inbox (${input.emailAddress}) had no messages on ${input.date}. There is nothing that needs your attention today.`
    : `Today you received ${emails.length} emails in your ${input.provider} inbox on ${input.date}. ${urgent.length > 0 ? `First, ${urgent.length} message${urgent.length === 1 ? "" : "s"} need immediate attention, including topics such as ${topSubjects || "time-sensitive requests"}.` : "Nothing appears to need immediate attention."} ${opportunities.length > 0 ? `In addition, ${opportunities.length} email${opportunities.length === 1 ? "" : "s"} may represent partnership or business opportunities worth a timely reply.` : ""} Overall, focus on the urgent items first, then review the rest when you have time.`;

  return capSummarizerResult({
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
    perEmailInsights: signals
      .filter(
        ({ signals: sig }) =>
          sig.isUrgent || sig.isOpportunity || (sig.urgencyScore > 0 && !sig.isPromotional),
      )
      .map(({ email, signals: sig }) => ({
        externalMessageId: email.externalMessageId,
        category: sig.isUrgent
          ? InsightCategory.URGENT
          : sig.isOpportunity
            ? InsightCategory.OPPORTUNITY
            : InsightCategory.ACTION_REQUIRED,
        reason: sig.matchedKeywords.slice(0, 3).join(", ") || undefined,
        urgencyScore: sig.urgencyScore,
      })),
    model: "fallback-rule",
    promptTokens: 0,
    completionTokens: 0,
  });
}

function capSummarizerResult(result: SummarizerResult): SummarizerResult {
  return {
    ...result,
    urgentItems: result.urgentItems.slice(0, 8),
    opportunities: result.opportunities.slice(0, 5),
    recommendedActions: result.recommendedActions.slice(0, 5),
    perEmailInsights: result.perEmailInsights
      .filter(
        (insight) =>
          insight.category === InsightCategory.URGENT ||
          insight.category === InsightCategory.OPPORTUNITY ||
          insight.category === InsightCategory.ACTION_REQUIRED,
      )
      .slice(0, 12),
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

  const userPrompt = `Analyze the inbox below and produce the executive briefing plus actionable breakdown.

In executive_briefing, every important email MUST name the sender as Name (email@domain.com) using the "from:" line — not just a first name.

Provider: ${input.provider}
Account: ${input.emailAddress}
Date: ${input.date}
Total emails: ${input.emails.length}

Emails:
${block}`;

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
    const mapped = mapUiSummaryToSummarizerResult(payload, input.emails);

    return capSummarizerResult({
      ...mapped,
      model: env.OPENAI_MODEL_SUMMARY,
      promptTokens: response.usage?.input_tokens ?? 0,
      completionTokens: response.usage?.output_tokens ?? 0,
    });
  } catch (error) {
    console.error("[summarizer] falling back due to AI error:", formatOpenAiError(error), error);
    return buildFallback(input);
  }
}

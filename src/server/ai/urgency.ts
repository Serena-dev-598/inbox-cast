import type { NormalizedEmail } from "@/server/email/normalize";

const URGENT_KEYWORDS = [
  "urgent",
  "asap",
  "immediately",
  "deadline",
  "critical",
  "important",
  "today",
  "overdue",
  "due today",
  "action required",
  "action needed",
  "respond by",
  "reply by",
  "payment failed",
  "payment due",
  "invoice overdue",
  "security alert",
  "expires today",
  "final notice",
];

const OPPORTUNITY_KEYWORDS = [
  "proposal",
  "partnership",
  "collaboration",
  "opportunity",
  "interested in",
  "looking to",
  "would like to",
  "quote",
  "demo",
  "meeting request",
  "rfp",
  "bid",
  "contract",
  "offer",
  "letter of intent",
];

const PROMOTIONAL_KEYWORDS = [
  "unsubscribe",
  "newsletter",
  "promo",
  "promotion",
  "discount",
  "sale",
  "deal",
  "save up to",
  "% off",
  "limited time",
  "free trial",
  "webinar",
];

export type RuleSignals = {
  isUrgent: boolean;
  isOpportunity: boolean;
  isPromotional: boolean;
  urgencyScore: number;
  matchedKeywords: string[];
};

export function detectRuleBasedSignals(email: NormalizedEmail): RuleSignals {
  const subject = (email.subject ?? "").toLowerCase();
  const body = (email.cleanText ?? "").toLowerCase().slice(0, 2000);
  const haystack = `${subject}\n${body}`;

  const matched: string[] = [];
  let urgency = 0;

  for (const keyword of URGENT_KEYWORDS) {
    if (haystack.includes(keyword)) {
      matched.push(keyword);
      urgency += subject.includes(keyword) ? 0.25 : 0.12;
    }
  }
  let opportunity = false;
  for (const keyword of OPPORTUNITY_KEYWORDS) {
    if (haystack.includes(keyword)) {
      matched.push(keyword);
      opportunity = true;
      urgency += subject.includes(keyword) ? 0.15 : 0.08;
    }
  }
  let promotional = false;
  for (const keyword of PROMOTIONAL_KEYWORDS) {
    if (haystack.includes(keyword)) {
      promotional = true;
      break;
    }
  }

  if (/\bRe:|\bFW:|\bFwd:/i.test(email.subject ?? "")) {
    urgency += 0.1;
  }
  if (/\?\s*$/.test(subject)) urgency += 0.05;

  const urgencyScore = Math.min(1, urgency);
  const isUrgent = urgencyScore >= 0.25;
  const isOpportunity = opportunity && !isUrgent;
  const isPromotional = promotional && !isUrgent && !isOpportunity;

  return {
    isUrgent,
    isOpportunity,
    isPromotional,
    urgencyScore,
    matchedKeywords: matched,
  };
}

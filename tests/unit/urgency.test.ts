import { describe, expect, it } from "vitest";

import { detectRuleBasedSignals } from "@/server/ai/urgency";
import type { NormalizedEmail } from "@/server/email/normalize";

function makeEmail(overrides: Partial<NormalizedEmail> = {}): NormalizedEmail {
  return {
    externalMessageId: "m1",
    subject: overrides.subject ?? "Hello",
    snippet: overrides.snippet ?? "",
    cleanText: overrides.cleanText ?? "",
    fromEmail: overrides.fromEmail ?? "alice@example.com",
    fromName: overrides.fromName,
    toEmails: overrides.toEmails ?? [],
    ccEmails: overrides.ccEmails ?? [],
    sentAt: overrides.sentAt ?? new Date(),
    receivedAt: overrides.receivedAt ?? new Date(),
  };
}

describe("urgency detection", () => {
  it("flags subject with deadline as urgent", () => {
    const result = detectRuleBasedSignals(
      makeEmail({ subject: "URGENT: deadline today", cleanText: "Please reply ASAP." }),
    );
    expect(result.isUrgent).toBe(true);
    expect(result.urgencyScore).toBeGreaterThan(0);
  });

  it("flags partnership inquiry as opportunity", () => {
    const result = detectRuleBasedSignals(
      makeEmail({
        subject: "Partnership opportunity",
        cleanText: "Would love to discuss a proposal.",
      }),
    );
    expect(result.isOpportunity).toBe(true);
  });

  it("classifies newsletters as promotional", () => {
    const result = detectRuleBasedSignals(
      makeEmail({
        subject: "Weekly newsletter — 50% off",
        cleanText: "Unsubscribe here.",
      }),
    );
    expect(result.isPromotional).toBe(true);
    expect(result.isUrgent).toBe(false);
  });

  it("returns neutral signals for plain mail", () => {
    const result = detectRuleBasedSignals(
      makeEmail({ subject: "Notes from yesterday", cleanText: "Sharing the recap." }),
    );
    expect(result.isUrgent).toBe(false);
    expect(result.isOpportunity).toBe(false);
    expect(result.isPromotional).toBe(false);
  });
});

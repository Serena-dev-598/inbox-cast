import { describe, expect, it } from "vitest";

import { cleanBody, normalizeOutlookMessage } from "@/server/email/normalize";

describe("email normalization", () => {
  it("strips HTML, signatures and quoted text", () => {
    const text = cleanBody(
      `<p>Hello,</p><p>Quick update on the launch.</p>\n-- \nJane\n> previous message`,
    );
    expect(text).toContain("Hello");
    expect(text).toContain("Quick update");
    expect(text).not.toContain("Jane");
    expect(text).not.toContain("previous message");
  });

  it("normalizes an Outlook message", () => {
    const result = normalizeOutlookMessage({
      id: "ms-1",
      subject: "Demo",
      bodyPreview: "Hi there",
      body: { content: "<p>Hi there</p>" },
      from: { emailAddress: { address: "ms@example.com", name: "Ms Sender" } },
      toRecipients: [{ emailAddress: { address: "me@me.com" } }],
      ccRecipients: [],
      sentDateTime: "2026-05-12T10:00:00Z",
      receivedDateTime: "2026-05-12T10:00:00Z",
    });
    expect(result.fromEmail).toBe("ms@example.com");
    expect(result.fromName).toBe("Ms Sender");
    expect(result.subject).toBe("Demo");
    expect(result.cleanText).toContain("Hi there");
  });
});

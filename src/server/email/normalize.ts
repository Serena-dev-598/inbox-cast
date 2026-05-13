import sanitizeHtml from "sanitize-html";

export type NormalizedEmail = {
  externalMessageId: string;
  subject: string;
  snippet: string;
  cleanText: string;
  fromEmail: string;
  fromName?: string;
  toEmails: string[];
  ccEmails: string[];
  receivedAt: Date;
  sentAt: Date;
};

function decodeBase64Url(input: string): string {
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function stripQuotedText(text: string): string {
  return text
    .split("\n")
    .filter((line) => !line.trimStart().startsWith(">") && !line.includes("wrote:"))
    .join("\n");
}

function stripSignatures(text: string): string {
  const markers = [
    "\n-- \n",
    "\nRegards,",
    "\nBest regards",
    "\nBest,",
    "\nThanks,",
    "\nCheers,",
    "\nSent from my",
  ];
  let output = text;
  for (const marker of markers) {
    const idx = output.indexOf(marker);
    if (idx > -1) output = output.slice(0, idx);
  }
  return output;
}

function compress(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanBody(rawHtmlOrText: string): string {
  const plain = sanitizeHtml(rawHtmlOrText, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return compress(stripSignatures(stripQuotedText(plain)));
}

function parseAddress(addressHeader?: string | null): { email: string; name?: string } {
  if (!addressHeader) return { email: "unknown@unknown" };
  const match = addressHeader.match(/^\s*"?([^"<]*)"?\s*<(.+@[^>]+)>\s*$/);
  if (match) {
    return { name: match[1]?.trim() || undefined, email: match[2]?.trim() ?? "unknown@unknown" };
  }
  return { email: addressHeader.trim() };
}

function headerValue(
  headers: Array<{ name?: string | null; value?: string | null }> | undefined,
  name: string,
): string | undefined {
  const header = headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return header?.value ?? undefined;
}

function collectBodyData(payload?: {
  body?: { data?: string | null };
  parts?: Array<{ body?: { data?: string | null }; parts?: unknown[] }>;
}): string {
  if (!payload) return "";
  const own = payload.body?.data ? decodeBase64Url(payload.body.data) : "";
  const childParts = payload.parts ?? [];
  const childText = childParts
    .map((part) => collectBodyData(part as Parameters<typeof collectBodyData>[0]))
    .join("\n");
  return [own, childText].filter(Boolean).join("\n");
}

export function normalizeGmailMessage(raw: {
  id?: string | null;
  snippet?: string | null;
  internalDate?: string | null;
  payload?: {
    headers?: Array<{ name?: string | null; value?: string | null }>;
    body?: { data?: string | null };
    parts?: Array<{ body?: { data?: string | null }; parts?: unknown[] }>;
  };
}): NormalizedEmail {
  const headers = raw.payload?.headers ?? [];
  const subject = headerValue(headers, "Subject") ?? "(No subject)";
  const from = parseAddress(headerValue(headers, "From"));
  const toEmails = (headerValue(headers, "To") ?? "")
    .split(",")
    .map((value) => parseAddress(value).email)
    .filter((value) => value && value !== "unknown@unknown");
  const ccEmails = (headerValue(headers, "Cc") ?? "")
    .split(",")
    .map((value) => parseAddress(value).email)
    .filter((value) => value && value !== "unknown@unknown");
  const sentAt = new Date(headerValue(headers, "Date") ?? Date.now());
  const receivedAt = raw.internalDate ? new Date(Number(raw.internalDate)) : sentAt;

  const body = collectBodyData(raw.payload);
  const cleanText = cleanBody(body || raw.snippet || "");

  return {
    externalMessageId: raw.id ?? "unknown",
    subject,
    snippet: raw.snippet ?? cleanText.slice(0, 200),
    cleanText,
    fromEmail: from.email,
    fromName: from.name,
    toEmails,
    ccEmails,
    sentAt,
    receivedAt,
  };
}

export function normalizeOutlookMessage(raw: {
  id?: string | null;
  subject?: string | null;
  bodyPreview?: string | null;
  body?: { content?: string | null; contentType?: string | null } | null;
  from?: { emailAddress?: { address?: string | null; name?: string | null } | null } | null;
  toRecipients?: Array<{ emailAddress?: { address?: string | null } | null }> | null;
  ccRecipients?: Array<{ emailAddress?: { address?: string | null } | null }> | null;
  sentDateTime?: string | null;
  receivedDateTime?: string | null;
}): NormalizedEmail {
  const cleanText = cleanBody(raw.body?.content ?? raw.bodyPreview ?? "");
  const fromEmail = raw.from?.emailAddress?.address ?? "unknown@unknown";
  const fromName = raw.from?.emailAddress?.name ?? undefined;
  return {
    externalMessageId: raw.id ?? "unknown",
    subject: raw.subject ?? "(No subject)",
    snippet: raw.bodyPreview ?? cleanText.slice(0, 200),
    cleanText,
    fromEmail,
    fromName,
    toEmails: (raw.toRecipients ?? [])
      .map((entry) => entry.emailAddress?.address ?? "")
      .filter(Boolean),
    ccEmails: (raw.ccRecipients ?? [])
      .map((entry) => entry.emailAddress?.address ?? "")
      .filter(Boolean),
    sentAt: new Date(raw.sentDateTime ?? Date.now()),
    receivedAt: new Date(raw.receivedDateTime ?? raw.sentDateTime ?? Date.now()),
  };
}

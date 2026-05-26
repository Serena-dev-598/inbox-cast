import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: Date | string, options?: Intl.DateTimeFormatOptions) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...options,
  }).format(date);
}

export function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60);
  return `${minutes}:${remaining.toString().padStart(2, "0")}`;
}

/** Calendar date (YYYY-MM-DD) in the user's local timezone. */
export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** UTC midnight for briefing date key (YYYY-MM-DD from picker; independent of fetch TZ). */
export function briefingDateToDb(date: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    throw new Error(`Invalid date: ${date}`);
  }
  return new Date(`${date}T00:00:00.000Z`);
}

/** @deprecated Use dayRangeInTimeZone(date, timeZone) for fetch; briefingDateToDb for DB keys. */
export function isoDateToRange(date: string) {
  const start = briefingDateToDb(date);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export function calendarDateFromDb(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toISOString().slice(0, 10);
}

const UNKNOWN_SENDER_EMAIL = "unknown@unknown";

export function isKnownSenderEmail(email?: string | null): email is string {
  const value = email?.trim();
  return Boolean(value && value !== UNKNOWN_SENDER_EMAIL);
}

/** Display line for email cards: "Name · email" or name/email only when one is missing. */
export function formatSenderLine(fromName?: string | null, fromEmail?: string | null): string {
  const name = fromName?.trim();
  const email = fromEmail?.trim();
  const hasEmail = isKnownSenderEmail(email);
  if (name && hasEmail) return `${name} · ${email}`;
  if (hasEmail) return email;
  if (name) return name;
  return "Unknown sender";
}

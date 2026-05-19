/** Fallback when `Intl.supportedValuesOf("timeZone")` is unavailable. */
export const BRIEFING_TIME_ZONE_IDS = [
  "UTC",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "Africa/Nairobi",
  "America/Anchorage",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "America/Caracas",
  "America/Chicago",
  "America/Denver",
  "America/Halifax",
  "America/Lima",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/New_York",
  "America/Phoenix",
  "America/Santiago",
  "America/Sao_Paulo",
  "America/Toronto",
  "America/Vancouver",
  "Asia/Baghdad",
  "Asia/Bangkok",
  "Asia/Colombo",
  "Asia/Dhaka",
  "Asia/Dubai",
  "Asia/Hong_Kong",
  "Asia/Ho_Chi_Minh",
  "Asia/Jakarta",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Kuala_Lumpur",
  "Asia/Manila",
  "Asia/Riyadh",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Taipei",
  "Asia/Tashkent",
  "Asia/Tehran",
  "Asia/Tokyo",
  "Asia/Yangon",
  "Atlantic/Reykjavik",
  "Australia/Adelaide",
  "Australia/Brisbane",
  "Australia/Melbourne",
  "Australia/Perth",
  "Australia/Sydney",
  "Europe/Amsterdam",
  "Europe/Athens",
  "Europe/Berlin",
  "Europe/Brussels",
  "Europe/Bucharest",
  "Europe/Dublin",
  "Europe/Helsinki",
  "Europe/Istanbul",
  "Europe/Lisbon",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Moscow",
  "Europe/Paris",
  "Europe/Prague",
  "Europe/Rome",
  "Europe/Stockholm",
  "Europe/Vienna",
  "Europe/Warsaw",
  "Europe/Zurich",
  "Pacific/Auckland",
  "Pacific/Fiji",
  "Pacific/Guam",
  "Pacific/Honolulu",
  "Pacific/Port_Moresby",
] as const;

const REGION_ORDER = [
  "UTC",
  "Etc",
  "Africa",
  "America",
  "Antarctica",
  "Arctic",
  "Asia",
  "Atlantic",
  "Australia",
  "Europe",
  "Indian",
  "Pacific",
] as const;

export function getBrowserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

function allBriefingTimeZoneIds(): string[] {
  if (typeof Intl !== "undefined" && "supportedValuesOf" in Intl) {
    return Intl.supportedValuesOf("timeZone");
  }
  return [...BRIEFING_TIME_ZONE_IDS];
}

function timeZoneOffsetMinutes(timeZone: string, at = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(at);
  const raw = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(raw);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number.parseInt(match[2] ?? "0", 10);
  const minutes = Number.parseInt(match[3] ?? "0", 10);
  return sign * (hours * 60 + minutes);
}

export function formatTimeZoneLabel(timeZone: string): string {
  const offset =
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value ?? "";

  if (timeZone === "UTC") {
    return offset ? `UTC (${offset})` : "UTC";
  }

  const segments = timeZone.split("/");
  const city = segments.at(-1)?.replace(/_/g, " ") ?? timeZone;
  const prefix =
    segments.length > 2
      ? segments
          .slice(1, -1)
          .join(", ")
          .replace(/_/g, " ")
      : (segments[0]?.replace(/_/g, " ") ?? "");
  const name = segments.length > 1 && prefix ? `${prefix} – ${city}` : city;
  return offset ? `${name} (${offset})` : name;
}

function timeZoneRegion(timeZone: string): string {
  if (!timeZone.includes("/")) return timeZone;
  return timeZone.split("/")[0] ?? "Other";
}

export type BriefingTimeZoneOption = {
  id: string;
  label: string;
};

export function briefingTimeZoneOptions(browserTimeZone?: string): BriefingTimeZoneOption[] {
  const ids = new Set(allBriefingTimeZoneIds());
  if (browserTimeZone && isValidIanaTimeZone(browserTimeZone)) {
    ids.add(browserTimeZone);
  }

  return [...ids]
    .sort((a, b) => {
      const offsetDiff = timeZoneOffsetMinutes(a) - timeZoneOffsetMinutes(b);
      if (offsetDiff !== 0) return offsetDiff;
      return formatTimeZoneLabel(a).localeCompare(formatTimeZoneLabel(b));
    })
    .map((id) => ({ id, label: formatTimeZoneLabel(id) }));
}

export type BriefingTimeZoneGroup = {
  region: string;
  options: BriefingTimeZoneOption[];
};

export function briefingTimeZoneGroups(browserTimeZone?: string): BriefingTimeZoneGroup[] {
  const options = briefingTimeZoneOptions(browserTimeZone);
  const byRegion = new Map<string, BriefingTimeZoneOption[]>();

  for (const option of options) {
    const region = timeZoneRegion(option.id);
    const list = byRegion.get(region) ?? [];
    list.push(option);
    byRegion.set(region, list);
  }

  const regionRank = (region: string) => {
    const index = REGION_ORDER.indexOf(region as (typeof REGION_ORDER)[number]);
    return index === -1 ? REGION_ORDER.length : index;
  };

  return [...byRegion.entries()]
    .sort(([a], [b]) => {
      const rankDiff = regionRank(a) - regionRank(b);
      if (rankDiff !== 0) return rankDiff;
      return a.localeCompare(b);
    })
    .map(([region, regionOptions]) => ({ region, options: regionOptions }));
}

export const BRIEFING_TIMEZONE_STORAGE_KEY = "inboxcast-briefing-timezone";

export function readStoredBriefingTimeZone(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(BRIEFING_TIMEZONE_STORAGE_KEY);
    return value && isValidIanaTimeZone(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredBriefingTimeZone(timeZone: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BRIEFING_TIMEZONE_STORAGE_KEY, timeZone);
  } catch {
    // ignore quota / private mode
  }
}

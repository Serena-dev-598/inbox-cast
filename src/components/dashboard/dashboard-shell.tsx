"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Provider } from "@prisma/client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProviderPanel } from "@/components/dashboard/provider-panel";
import { GmailIcon, OutlookIcon } from "@/components/dashboard/provider-icons";
import {
  getBrowserTimeZone,
  isValidIanaTimeZone,
  readStoredBriefingTimeZone,
  writeStoredBriefingTimeZone,
} from "@/lib/timezones";
import { todayISO } from "@/lib/utils";
import type { ConnectedAccountSummary, SerializedSummary } from "@/types/summary";

type Props = {
  initialDate: string;
  initialTimeZone: string;
  initialTab: "gmail" | "outlook";
  accounts: ConnectedAccountSummary[];
  summaries: {
    GMAIL: SerializedSummary | null;
    OUTLOOK: SerializedSummary | null;
  };
};

function resolveClientTimeZone(initialTimeZone: string): string {
  if (initialTimeZone !== "UTC") return initialTimeZone;
  const stored = readStoredBriefingTimeZone();
  if (stored) return stored;
  return getBrowserTimeZone();
}

export function DashboardShell({
  initialDate,
  initialTimeZone,
  initialTab,
  accounts,
  summaries,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const gmailAccount = accounts.find((a) => a.provider === Provider.GMAIL) ?? null;
  const outlookAccount = accounts.find((a) => a.provider === Provider.OUTLOOK) ?? null;

  const [date, setDate] = React.useState(initialDate);
  const [timeZone, setTimeZone] = React.useState(() => resolveClientTimeZone(initialTimeZone));
  const [tab, setTab] = React.useState<"gmail" | "outlook">(initialTab);
  const [summaryState, setSummaryState] = React.useState(summaries);

  React.useEffect(() => {
    setDate(initialDate);
    setTab(initialTab);
    if (initialTimeZone !== "UTC" && isValidIanaTimeZone(initialTimeZone)) {
      setTimeZone(initialTimeZone);
    }
  }, [initialDate, initialTab, initialTimeZone]);

  React.useEffect(() => {
    setSummaryState(summaries);
  }, [summaries]);

  const updateSummary = React.useCallback(
    (provider: Provider, next: SerializedSummary | null) => {
      setSummaryState((prev) => ({ ...prev, [provider]: next }));
    },
    [],
  );

  const pushState = React.useCallback(
    (next: { date?: string; timeZone?: string; tab?: "gmail" | "outlook" }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("date", next.date ?? date);
      params.set("tz", next.timeZone ?? timeZone);
      params.set("tab", next.tab ?? tab);
      router.replace(`/dashboard?${params.toString()}`, { scroll: false });
    },
    [date, timeZone, tab, router, searchParams],
  );

  const clearSummaries = React.useCallback(() => {
    setSummaryState({ GMAIL: null, OUTLOOK: null });
  }, []);

  const handleDateChange = React.useCallback(
    (nextDate: string) => {
      setDate(nextDate);
      clearSummaries();
    },
    [clearSummaries],
  );

  const handleTimeZoneChange = React.useCallback(
    (nextTimeZone: string) => {
      setTimeZone(nextTimeZone);
      writeStoredBriefingTimeZone(nextTimeZone);
      clearSummaries();
    },
    [clearSummaries],
  );

  React.useEffect(() => {
    if (date !== initialDate || tab !== initialTab || timeZone !== initialTimeZone) {
      pushState({ date, timeZone, tab });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, timeZone, tab]);

  React.useEffect(() => {
    const max = todayISO();
    if (date > max) setDate(max);
  }, [date]);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1>
        <p className="text-muted-foreground">
          Connect Gmail or Outlook, pick a date and time zone, and generate your AI briefing.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as "gmail" | "outlook")}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="gmail" className="gap-2">
            <GmailIcon className="h-4 w-4" /> Gmail
          </TabsTrigger>
          <TabsTrigger value="outlook" className="gap-2">
            <OutlookIcon className="h-4 w-4" /> Outlook
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gmail">
          <ProviderPanel
            provider={Provider.GMAIL}
            label="Gmail"
            account={gmailAccount}
            summary={summaryState.GMAIL}
            date={date}
            timeZone={timeZone}
            onDateChange={handleDateChange}
            onTimeZoneChange={handleTimeZoneChange}
            onSummaryChange={updateSummary}
          />
        </TabsContent>

        <TabsContent value="outlook">
          <ProviderPanel
            provider={Provider.OUTLOOK}
            label="Outlook"
            account={outlookAccount}
            summary={summaryState.OUTLOOK}
            date={date}
            timeZone={timeZone}
            onDateChange={handleDateChange}
            onTimeZoneChange={handleTimeZoneChange}
            onSummaryChange={updateSummary}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Provider } from "@prisma/client";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  CircleSlash,
  Globe,
  Link2Off,
  Loader2,
  PlugZap,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { ExecutiveSummary } from "@/components/dashboard/executive-summary";
import { UrgentPanel } from "@/components/dashboard/urgent-panel";
import { OpportunitiesPanel } from "@/components/dashboard/opportunities-panel";
import { TopSenders } from "@/components/dashboard/top-senders";
import { RecommendedActions } from "@/components/dashboard/recommended-actions";
import { InsightsGroupedByCategory } from "@/components/dashboard/insights-grouped";
import { AudioPlayer } from "@/components/dashboard/audio-player";
import { briefingTimeZoneGroups } from "@/lib/timezones";
import { cn, todayISO } from "@/lib/utils";
import type { ConnectedAccountSummary, SerializedSummary } from "@/types/summary";

export type SummaryUpdater = (
  provider: Provider,
  next: SerializedSummary | null,
) => void;

const briefingFieldClass = cn(
  "flex h-10 w-full rounded-md border border-input bg-background text-sm text-foreground shadow-sm",
  "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

type Props = {
  provider: Provider;
  label: "Gmail" | "Outlook";
  account: ConnectedAccountSummary | null;
  summary: SerializedSummary | null;
  date: string;
  timeZone: string;
  onDateChange: (date: string) => void;
  onTimeZoneChange: (timeZone: string) => void;
  onSummaryChange: SummaryUpdater;
};

export function ProviderPanel({
  provider,
  label,
  account,
  summary,
  date,
  timeZone,
  onDateChange,
  onTimeZoneChange,
  onSummaryChange,
}: Props) {
  const router = useRouter();
  const [summarizing, setSummarizing] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);

  const timeZoneGroups = React.useMemo(
    () => briefingTimeZoneGroups(timeZone),
    [timeZone],
  );

  const providerKey = provider === Provider.GMAIL ? "gmail" : "outlook";
  const isConnected = Boolean(account);
  const summaryForDate = summary?.date === date ? summary : null;

  async function summarize() {
    if (!account) {
      toast.error(`Connect your ${label} account first.`);
      return;
    }
    setSummarizing(true);
    try {
      const response = await fetch("/api/summaries/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, date, timeZone }),
      });
      const data = (await response.json()) as {
        summary?: SerializedSummary;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Failed to summarize");
      if (data.summary) {
        onSummaryChange(provider, data.summary);
      }
      toast.success(`Generated ${label} briefing and audio for ${date}`);
      router.replace(`/dashboard?date=${date}&tz=${encodeURIComponent(timeZone)}&tab=${providerKey}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to summarize");
    } finally {
      setSummarizing(false);
    }
  }

  async function disconnect() {
    if (!account) return;
    setDisconnecting(true);
    try {
      const response = await fetch(`/api/integrations/${providerKey}/disconnect`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to disconnect");
      onSummaryChange(provider, null);
      toast.success(`${label} disconnected`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to disconnect");
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <motion.div
      key={provider}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              {label} workspace
              {isConnected ? (
                <Badge variant="success">Connected</Badge>
              ) : (
                <Badge variant="warning">Not connected</Badge>
              )}
            </CardTitle>
            <CardDescription>
              {isConnected
                ? `Reading from ${account?.emailAddress} (read-only)`
                : `Connect ${label} to start summarizing your inbox.`}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isConnected ? (
              <Button
                variant="outline"
                size="sm"
                onClick={disconnect}
                disabled={disconnecting}
              >
                {disconnecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Disconnecting…
                  </>
                ) : (
                  <>
                    <Link2Off className="h-4 w-4" /> Disconnect
                  </>
                )}
              </Button>
            ) : (
              <Button asChild variant="gradient" size="sm">
                <a href={`/api/integrations/${providerKey}/connect`}>
                  <PlugZap className="h-4 w-4" /> Connect {label}
                </a>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end">
            <div className="space-y-2">
              <Label htmlFor={`${providerKey}-date`} className="text-muted-foreground">
                Briefing date
              </Label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id={`${providerKey}-date`}
                  type="date"
                  value={date}
                  max={todayISO()}
                  onChange={(event) => onDateChange(event.target.value)}
                  className={cn(
                    briefingFieldClass,
                    "h-10 py-0 pl-9 pr-10",
                    "[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0",
                    "[&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-10",
                    "[&::-webkit-calendar-picker-indicator]:cursor-pointer",
                    "[&::-webkit-calendar-picker-indicator]:opacity-0",
                  )}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${providerKey}-timezone`} className="text-muted-foreground">
                Time zone
              </Label>
              <div className="relative">
                <Globe className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  id={`${providerKey}-timezone`}
                  value={timeZone}
                  onChange={(event) => onTimeZoneChange(event.target.value)}
                  className={cn(briefingFieldClass, "appearance-none pl-9 pr-9")}
                >
                  {timeZoneGroups.map((group) => (
                    <optgroup key={group.region} label={group.region}>
                      {group.options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
            <div className="flex sm:col-span-2 lg:col-span-1 lg:items-end lg:justify-end">
              <Button
                variant="gradient"
                className="h-10 w-full sm:w-auto"
                onClick={summarize}
                disabled={!isConnected || summarizing}
              >
                {summarizing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />{" "}
                    {summaryForDate ? "Regenerating…" : "Summarizing…"}
                  </>
                ) : summaryForDate ? (
                  <>
                    <RefreshCw className="h-4 w-4" /> Regenerate
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Summarize
                  </>
                )}
              </Button>
            </div>
          </div>
          <p className="-mt-1 text-xs leading-relaxed text-muted-foreground">
            Inbox emails for this calendar day in the selected zone.
          </p>
        </CardContent>
      </Card>

      <AnimatePresence mode="wait">
        {summarizing ? (
            <motion.div
              key="summarizing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              <SummarizingPlaceholder label={label} date={date} />
              <AudioPlayer audioUrl={null} pending />
            </motion.div>
        ) : summaryForDate ? (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            <SummaryCards summary={summaryForDate} />
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <ExecutiveSummary summary={summaryForDate} />
                <UrgentPanel items={summaryForDate.urgentItems} />
                <OpportunitiesPanel items={summaryForDate.opportunities} />
                <InsightsGroupedByCategory insights={summaryForDate.insights} />
              </div>
              <div className="space-y-6">
                <AudioPlayer
                  audioUrl={summaryForDate.audioUrl}
                  durationSecs={summaryForDate.audioDurationSecs}
                />
                <TopSenders senders={summaryForDate.topSenders} />
                <RecommendedActions actions={summaryForDate.recommendedActions} />
              </div>
            </div>
          </motion.div>
        ) : !isConnected ? (
          <motion.div
            key="not-connected"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <EmptyState
              icon={PlugZap}
              title={`Connect your ${label} account`}
              description={`Use a read-only OAuth scope. Tokens are encrypted at rest and only used to fetch emails for the day you select.`}
              action={
                <Button asChild variant="gradient">
                  <a href={`/api/integrations/${providerKey}/connect`}>
                    <PlugZap className="h-4 w-4" /> Connect {label}
                  </a>
                </Button>
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <EmptyState
              icon={CircleSlash}
              title={`No briefing for ${date} yet`}
              description="Pick a date and tap Summarize to generate your AI briefing."
              action={
                <Button variant="gradient" onClick={summarize} disabled={summarizing}>
                  <Sparkles className="h-4 w-4" /> Summarize
                </Button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SummarizingPlaceholder({ label, date }: { label: string; date: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex items-center gap-4 py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <div className="space-y-1">
          <p className="font-medium">Summarizing {label} for {date}…</p>
          <p className="text-sm text-muted-foreground">
            Fetching emails, writing your executive summary, and creating the audio briefing.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: typeof AlertTriangle;
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  return (
    <Card className="border-dashed text-center">
      <CardContent className="space-y-4 py-16">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-6 w-6" />
        </span>
        <div className="space-y-1">
          <p className="text-lg font-semibold">{title}</p>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">{description}</p>
        </div>
        <div>{action}</div>
      </CardContent>
    </Card>
  );
}

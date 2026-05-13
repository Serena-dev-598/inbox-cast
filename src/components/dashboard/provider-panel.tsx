"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Provider } from "@prisma/client";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  CircleSlash,
  Link2Off,
  Loader2,
  PlugZap,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { ExecutiveSummary } from "@/components/dashboard/executive-summary";
import { UrgentPanel } from "@/components/dashboard/urgent-panel";
import { OpportunitiesPanel } from "@/components/dashboard/opportunities-panel";
import { TopSenders } from "@/components/dashboard/top-senders";
import { RecommendedActions } from "@/components/dashboard/recommended-actions";
import { InsightsGroupedByCategory } from "@/components/dashboard/insights-grouped";
import { AudioPlayer } from "@/components/dashboard/audio-player";
import { todayISO } from "@/lib/utils";
import type { ConnectedAccountSummary, SerializedSummary } from "@/types/summary";

export type SummaryUpdater = (
  provider: Provider,
  next: SerializedSummary | null,
) => void;

type Props = {
  provider: Provider;
  label: "Gmail" | "Outlook";
  account: ConnectedAccountSummary | null;
  summary: SerializedSummary | null;
  date: string;
  onDateChange: (date: string) => void;
  onSummaryChange: SummaryUpdater;
};

export function ProviderPanel({
  provider,
  label,
  account,
  summary,
  date,
  onDateChange,
  onSummaryChange,
}: Props) {
  const router = useRouter();
  const [summarizing, setSummarizing] = React.useState(false);
  const [audioLoading, setAudioLoading] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);

  const providerKey = provider === Provider.GMAIL ? "gmail" : "outlook";
  const isConnected = Boolean(account);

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
        body: JSON.stringify({ provider, date }),
      });
      const data = (await response.json()) as {
        summary?: SerializedSummary;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Failed to summarize");
      if (data.summary) {
        onSummaryChange(provider, data.summary);
      }
      toast.success(`Generated ${label} summary for ${date}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to summarize");
    } finally {
      setSummarizing(false);
    }
  }

  async function generateAudio() {
    setAudioLoading(true);
    try {
      const response = await fetch("/api/summaries/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, date }),
      });
      const data = (await response.json()) as {
        summary?: SerializedSummary;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Failed to generate audio");
      if (data.summary) {
        onSummaryChange(provider, data.summary);
      }
      toast.success("Audio briefing ready");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate audio");
    } finally {
      setAudioLoading(false);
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
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <label
                htmlFor={`${providerKey}-date`}
                className="text-sm font-medium text-muted-foreground"
              >
                Briefing date
              </label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id={`${providerKey}-date`}
                  type="date"
                  value={date}
                  max={todayISO()}
                  onChange={(event) => onDateChange(event.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex flex-1 flex-wrap gap-2 sm:justify-end">
              <Button
                variant="gradient"
                onClick={summarize}
                disabled={!isConnected || summarizing}
              >
                {summarizing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Summarizing…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Summarize
                  </>
                )}
              </Button>
              {summary ? (
                <Button variant="secondary" onClick={summarize} disabled={summarizing}>
                  <RefreshCw className="h-4 w-4" /> Regenerate
                </Button>
              ) : null}
              {summary && summary.totalEmails > 0 ? (
                <Button variant="outline" onClick={generateAudio} disabled={audioLoading}>
                  {audioLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Generating audio…
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />{" "}
                      {summary.audioUrl ? "Regenerate audio" : "Generate audio"}
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <AnimatePresence mode="wait">
        {summarizing ? (
          <motion.div
            key="summarizing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <SummarizingPlaceholder label={label} date={date} />
          </motion.div>
        ) : summary ? (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            <SummaryCards summary={summary} />
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <ExecutiveSummary summary={summary} />
                <UrgentPanel items={summary.urgentItems} />
                <OpportunitiesPanel items={summary.opportunities} />
                <InsightsGroupedByCategory insights={summary.insights} />
              </div>
              <div className="space-y-6">
                <AudioPlayer
                  audioUrl={summary.audioUrl}
                  loading={audioLoading}
                  onGenerate={generateAudio}
                />
                <TopSenders senders={summary.topSenders} />
                <RecommendedActions actions={summary.recommendedActions} />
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
            Fetching emails, cleaning content, detecting urgency, and writing your briefing.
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

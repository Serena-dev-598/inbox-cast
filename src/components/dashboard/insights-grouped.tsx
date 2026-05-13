"use client";

import { motion } from "framer-motion";
import { InsightCategory } from "@prisma/client";
import {
  AlertOctagon,
  Bell,
  ListChecks,
  Megaphone,
  Sparkles,
  Tag,
  UserCircle2,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { SerializedSummary } from "@/types/summary";

type Insight = SerializedSummary["insights"][number];

type Props = {
  insights: Insight[];
};

const CATEGORY_META: Record<
  InsightCategory,
  { label: string; icon: typeof AlertOctagon; tone: string; badge: "destructive" | "warning" | "info" | "success" | "secondary" }
> = {
  URGENT: {
    label: "Urgent",
    icon: AlertOctagon,
    tone: "text-rose-500 dark:text-rose-400",
    badge: "destructive",
  },
  OPPORTUNITY: {
    label: "Opportunities",
    icon: Sparkles,
    tone: "text-amber-500 dark:text-amber-400",
    badge: "warning",
  },
  ACTION_REQUIRED: {
    label: "Action required",
    icon: ListChecks,
    tone: "text-blue-500 dark:text-blue-400",
    badge: "info",
  },
  PROMOTIONAL: {
    label: "Promotional",
    icon: Megaphone,
    tone: "text-sky-500 dark:text-sky-400",
    badge: "secondary",
  },
  INFORMATIONAL: {
    label: "Informational",
    icon: Bell,
    tone: "text-muted-foreground",
    badge: "secondary",
  },
  PERSONAL: {
    label: "Personal",
    icon: UserCircle2,
    tone: "text-emerald-500 dark:text-emerald-400",
    badge: "success",
  },
  OTHER: {
    label: "Other",
    icon: Tag,
    tone: "text-muted-foreground",
    badge: "secondary",
  },
};

const ORDER: InsightCategory[] = [
  "URGENT",
  "OPPORTUNITY",
  "ACTION_REQUIRED",
  "PROMOTIONAL",
  "INFORMATIONAL",
  "PERSONAL",
  "OTHER",
];

export function InsightsGroupedByCategory({ insights }: Props) {
  const grouped = ORDER.map((category) => ({
    category,
    items: insights.filter((insight) => insight.category === category),
  })).filter((group) => group.items.length > 0);

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="h-5 w-5" /> Email insights by category
        </CardTitle>
        <CardDescription>Per-email AI classification of your inbox.</CardDescription>
      </CardHeader>
      <CardContent>
        {grouped.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground">
            No emails to display for this date.
          </p>
        ) : (
          <div className="space-y-6">
            {grouped.map((group, groupIndex) => {
              const meta = CATEGORY_META[group.category];
              return (
                <motion.section
                  key={group.category}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: groupIndex * 0.05 }}
                >
                  <header className="mb-3 flex items-center gap-2">
                    <span className={`grid h-7 w-7 place-items-center rounded-md bg-muted ${meta.tone}`}>
                      <meta.icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold">{meta.label}</h3>
                    <Badge variant={meta.badge} className="ml-1">
                      {group.items.length}
                    </Badge>
                  </header>
                  <ul className="space-y-2">
                    {group.items.slice(0, 8).map((item) => (
                      <li
                        key={item.id}
                        className="rounded-lg border bg-card p-3 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate text-sm font-medium">{item.subject}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.fromName ? `${item.fromName} · ` : ""}
                              {item.fromEmail}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatDate(item.receivedAt, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        {item.reason ? (
                          <p className="mt-1.5 text-xs text-muted-foreground">{item.reason}</p>
                        ) : null}
                      </li>
                    ))}
                    {group.items.length > 8 ? (
                      <li className="px-1 text-xs text-muted-foreground">
                        + {group.items.length - 8} more in this category
                      </li>
                    ) : null}
                  </ul>
                </motion.section>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

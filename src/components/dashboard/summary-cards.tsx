"use client";

import { motion } from "framer-motion";
import { AlertOctagon, Inbox, Sparkles, Tags } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import type { SerializedSummary } from "@/types/summary";

type Props = {
  summary: SerializedSummary;
};

export function SummaryCards({ summary }: Props) {
  const cards = [
    {
      label: "Total emails",
      value: summary.totalEmails,
      icon: Inbox,
      tone: "text-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Immediate attention",
      value: summary.urgentCount,
      icon: AlertOctagon,
      tone: "text-rose-500 dark:text-rose-400",
      bg: "bg-rose-500/10",
    },
    {
      label: "Action required",
      value: summary.opportunityCount,
      icon: Sparkles,
      tone: "text-amber-500 dark:text-amber-400",
      bg: "bg-amber-500/10",
    },
    {
      label: "Informational",
      value: summary.promotionalCount,
      icon: Tags,
      tone: "text-sky-500 dark:text-sky-400",
      bg: "bg-sky-500/10",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card, index) => (
        <motion.div
          key={card.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: index * 0.05 }}
        >
          <Card className="border-border/60">
            <CardContent className="flex items-center gap-4 p-5">
              <span className={`grid h-11 w-11 place-items-center rounded-lg ${card.bg} ${card.tone}`}>
                <card.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-semibold leading-none">{card.value}</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}

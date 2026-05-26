"use client";

import { AlertOctagon } from "lucide-react";
import { motion } from "framer-motion";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatSenderLine } from "@/lib/utils";
import { formatUrgencyPercent } from "@/lib/urgency-score";
import type { SerializedSummary } from "@/types/summary";

type Item = SerializedSummary["urgentItems"][number];

type Props = {
  items: Item[];
};

export function UrgentPanel({ items }: Props) {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertOctagon className="h-5 w-5 text-rose-500" /> Requires immediate attention
        </CardTitle>
        <CardDescription>
          Meetings, deadlines, clients waiting, and other time-sensitive items.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground">
            Nothing urgent today.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item, index) => (
              <motion.li
                key={`${item.fromEmail}-${item.subject}-${index}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.04 }}
                className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{item.subject}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatSenderLine(item.fromName, item.fromEmail)}
                    </p>
                  </div>
                  <Badge variant="destructive" className="shrink-0">
                    {formatUrgencyPercent(item.urgencyScore ?? 0.5)}% urgent
                  </Badge>
                </div>
                {item.reason ? (
                  <p className="mt-2 text-sm text-foreground/80">
                    <span className="font-medium">Why:</span> {item.reason}
                  </p>
                ) : null}
                {item.suggestedAction ? (
                  <p className="mt-1 text-sm text-foreground/80">
                    <span className="font-medium">Action:</span> {item.suggestedAction}
                  </p>
                ) : null}
              </motion.li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

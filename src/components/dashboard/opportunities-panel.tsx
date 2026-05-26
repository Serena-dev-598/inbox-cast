"use client";

import { Sparkles } from "lucide-react";
import { motion } from "framer-motion";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatSenderLine } from "@/lib/utils";
import type { SerializedSummary } from "@/types/summary";

type Item = SerializedSummary["opportunities"][number];

type Props = {
  items: Item[];
};

export function OpportunitiesPanel({ items }: Props) {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-500" /> Business opportunities
        </CardTitle>
        <CardDescription>Inbound interest, partnerships and intros.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground">
            No new opportunities flagged for this date.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item, index) => (
              <motion.li
                key={`${item.fromEmail}-${item.subject}-${index}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.04 }}
                className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{item.subject}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatSenderLine(item.fromName, item.fromEmail)}
                    </p>
                  </div>
                  <Badge variant="warning" className="shrink-0">
                    Opportunity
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

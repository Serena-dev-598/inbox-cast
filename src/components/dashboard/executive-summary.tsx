"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { SerializedSummary } from "@/types/summary";

type Props = {
  summary: SerializedSummary;
};

export function ExecutiveSummary({ summary }: Props) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                AI executive summary
              </CardTitle>
              <CardDescription>
                {formatDate(summary.date)}
                {" · Generated at "}
                {formatDate(summary.updatedAt, { hour: "2-digit", minute: "2-digit" })}
                {" · "}
                {summary.emailAddress}
              </CardDescription>
            </div>
            <Badge variant="info" className="hidden sm:inline-flex">
              {summary.model ?? "AI"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-base leading-relaxed text-foreground/90 whitespace-pre-wrap">
            {summary.executiveSummary || "No summary text was produced."}
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

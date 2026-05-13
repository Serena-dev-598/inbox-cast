"use client";

import { CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  actions: string[];
};

export function RecommendedActions({ actions }: Props) {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Recommended actions
        </CardTitle>
      </CardHeader>
      <CardContent>
        {actions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No actions to recommend.</p>
        ) : (
          <ul className="space-y-2">
            {actions.map((action, index) => (
              <motion.li
                key={action + index}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.04 }}
                className="flex items-start gap-2 text-sm"
              >
                <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                </span>
                <span className="text-foreground/90">{action}</span>
              </motion.li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

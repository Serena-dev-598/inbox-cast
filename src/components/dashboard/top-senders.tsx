"use client";

import { motion } from "framer-motion";
import { Users } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type Sender = { sender: string; emailCount: number };

type Props = {
  senders: Sender[];
};

function initials(value: string) {
  const cleaned = value.replace(/<[^>]+>/g, "").trim() || value;
  return cleaned
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TopSenders({ senders }: Props) {
  const top = senders.slice(0, 6);
  const total = senders.reduce((sum, s) => sum + s.emailCount, 0);

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4" /> Top senders
        </CardTitle>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">No senders to display.</p>
        ) : (
          <ul className="space-y-3">
            {top.map((entry, index) => {
              const width = total > 0 ? Math.round((entry.emailCount / total) * 100) : 0;
              return (
                <motion.li
                  key={`${entry.sender}-${index}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.04 }}
                  className="space-y-1.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8 text-xs">
                      <AvatarFallback>{initials(entry.sender)}</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-1 items-center justify-between gap-3 text-sm">
                      <span className="truncate" title={entry.sender}>{entry.sender}</span>
                      <span className="shrink-0 font-medium tabular-nums">{entry.emailCount}</span>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${width}%` }}
                      transition={{ duration: 0.4, delay: index * 0.05 }}
                    />
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

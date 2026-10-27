"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Sparkles, X, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SmartNudge } from "@/features/nudges/types";
import { dismissNudgeAction } from "@/features/nudges/actions";
import { logger } from "@/lib/logger";

interface SmartNudgesCardProps {
  eventId: string;
  initialNudges: SmartNudge[];
}

export function SmartNudgesCard({ eventId, initialNudges }: SmartNudgesCardProps) {
  const [nudges, setNudges] = useState<SmartNudge[]>(initialNudges);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (nudges.length === 0) {
    return null;
  }

  function handleDismiss(nudgeKey: string) {
    setPendingKey(nudgeKey);
    // Optimistic removal
    setNudges((prev) => prev.filter((n) => n.key !== nudgeKey));

    startTransition(async () => {
      try {
        await dismissNudgeAction({ eventId, nudgeKey });
      } catch (err) {
        logger.error("Failed to dismiss nudge", {
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        setPendingKey(null);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
          </div>
          <h3 className="text-sm font-bold text-foreground">Co-Pilot Smart Nudges</h3>
          <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
            Co-pilot
          </Badge>
        </div>
        <span className="text-[11px] text-muted-foreground">Dismissible for 7 days</span>
      </div>

      <div className="grid gap-2.5">
        {nudges.map((nudge) => (
          <div
            key={nudge.key}
            className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-card/80 text-xs shadow-xs gap-3 group"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              {nudge.category === "celebration" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />
              )}
              <span className="text-foreground leading-relaxed">{nudge.message}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="ghost" asChild className="h-7 text-xs px-2 gap-1 text-primary">
                <Link href={nudge.linkPath}>
                  <span>View</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDismiss(nudge.key)}
                disabled={pendingKey === nudge.key}
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                title="Dismiss for 7 days"
              >
                <X className="h-3.5 w-3.5" />
                <span className="sr-only">Dismiss</span>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toggleEventRsvpAction, regenerateGeneralRsvpTokenAction } from "@/features/guests/actions";
import { Copy, Check, RefreshCw, Loader2, Globe } from "lucide-react";

interface RsvpSettingsCardProps {
  eventId: string;
  isOwner: boolean;
  initialEnabled: boolean;
  initialTokenHash: string | null;
  eventStatus: string;
}

export function RsvpSettingsCard({
  eventId,
  isOwner,
  initialEnabled,
  initialTokenHash,
  eventStatus,
}: RsvpSettingsCardProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleToggle() {
    setError(null);
    startTransition(async () => {
      const nextState = !enabled;
      const res = await toggleEventRsvpAction(eventId, nextState);
      if (res.success && res.rsvpEnabled !== undefined) {
        setEnabled(Boolean(res.rsvpEnabled));
        if (res.joinUrl) {
          setJoinUrl(res.joinUrl);
        }
      } else {
        setError(res.error || "Failed to update RSVP settings.");
      }
    });
  }

  function handleRegenerate() {
    setError(null);
    startTransition(async () => {
      const res = await regenerateGeneralRsvpTokenAction(eventId);
      if (res.success && res.joinUrl) {
        setJoinUrl(res.joinUrl);
        setEnabled(true);
      } else {
        setError(res.error || "Failed to regenerate RSVP link.");
      }
    });
  }

  function handleCopy() {
    if (!joinUrl) return;
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <span>Public RSVP & Registration Link</span>
            </CardTitle>
            <CardDescription>
              Allow attendees to discover and register for this event via a shareable public link (/join/[token]).
            </CardDescription>
          </div>

          {isOwner && (
            <div className="flex items-center gap-2">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={handleToggle}
                  disabled={isPending}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:width-5 after:transition-all peer-checked:bg-primary"></div>
                <span className="ml-2 text-xs font-medium text-foreground">
                  {enabled ? "Enabled" : "Disabled"}
                </span>
              </label>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive">
            {error}
          </div>
        )}

        {enabled ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {eventStatus !== "PUBLISHED" ? (
                <span className="text-amber-500 font-medium">
                  Note: The event must be PUBLISHED for visitors to access the registration link.
                </span>
              ) : (
                "Share this link publicly with prospective attendees:"
              )}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 rounded-md border border-input bg-muted/30 px-3 py-2 text-xs font-mono text-foreground truncate select-all">
                {joinUrl ? joinUrl : (initialTokenHash ? "(Link active — click Regenerate to view new full URL)" : "Click Regenerate to generate share link")}
              </div>

              {joinUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="gap-1.5 shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy Link"}
                </Button>
              )}

              {isOwner && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRegenerate}
                  disabled={isPending}
                  className="gap-1.5 shrink-0"
                  title="Generate a new registration link and invalidate the old one"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  {joinUrl || initialTokenHash ? "Regenerate Link" : "Generate Link"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            General RSVP is currently disabled. Toggle it on to generate a public join link for this event.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

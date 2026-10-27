"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleExploreListingAction } from "@/features/explore/actions";
import { Compass, AlertCircle, CheckCircle2, Loader2, Info } from "lucide-react";

interface ExploreSettingsCardProps {
  eventId: string;
  isOwnerOrManager: boolean;
  initialListedInExplore: boolean;
  eventStatus: string;
  eventVisibility: string;
  isSuspended: boolean;
}

export function ExploreSettingsCard({
  eventId,
  isOwnerOrManager,
  initialListedInExplore,
  eventStatus,
  eventVisibility,
  isSuspended,
}: ExploreSettingsCardProps) {
  const [listed, setListed] = useState(initialListedInExplore);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isPublished = eventStatus === "PUBLISHED";
  const isPublic = eventVisibility === "PUBLIC";
  const canToggle = isOwnerOrManager && isPublished && isPublic && !isSuspended;

  let disabledReason: string | null = null;
  if (!isOwnerOrManager) {
    disabledReason = "Only the event Owner or Manager can manage Explore visibility.";
  } else if (!isPublished) {
    disabledReason = "Event must be PUBLISHED before it can be listed on the public Explore page.";
  } else if (!isPublic) {
    disabledReason = `Event visibility is currently ${eventVisibility}. It must be set to PUBLIC to be listed on Explore.`;
  } else if (isSuspended) {
    disabledReason = "Event is suspended and cannot be featured publicly.";
  }

  function handleToggle() {
    if (!canToggle || isPending) return;

    const nextState = !listed;
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const res = await toggleExploreListingAction({
        eventId,
        listedInExplore: nextState,
      });

      if (res.success) {
        setListed(nextState);
        setSuccessMessage(
          nextState
            ? "Your event is now listed on the public Explore page."
            : "Your event was removed from the public Explore page."
        );
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setErrorMessage(res.error || "Failed to update Explore listing.");
      }
    });
  }

  return (
    <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <Compass className="h-4 w-4 text-primary" />
              <span>Public Explore Directory</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Anyone can find this event on the public Explore page. Your event name, date, venue name, category, banner and ticket price range will be public.
            </CardDescription>
          </div>

          <Badge
            variant="outline"
            className={`text-xs font-semibold self-start sm:self-auto ${
              listed
                ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
                : "text-muted-foreground"
            }`}
          >
            {listed ? "Listed on Explore" : "Not listed"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card">
          <div className="space-y-1">
            <span className="text-sm font-semibold text-foreground">Show in Explore</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Opt-in to make your event discoverable on the public /explore directory. Default is OFF.
            </p>
            {disabledReason && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 pt-1 font-medium">
                <Info className="h-3 w-3 shrink-0" />
                <span>{disabledReason}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            <button
              type="button"
              role="switch"
              aria-checked={listed}
              disabled={!canToggle || isPending}
              onClick={handleToggle}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
                listed ? "bg-primary" : "bg-muted"
              }`}
            >
              <span className="sr-only">Toggle Explore listing</span>
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow-lg ring-0 transition duration-200 ease-in-out ${
                  listed ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            {isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

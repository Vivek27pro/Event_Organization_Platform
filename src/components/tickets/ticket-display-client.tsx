"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

export function PrintTicketButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => window.print()}
      className="print:hidden gap-2 shadow-xs hover:bg-muted"
    >
      <Printer className="h-4 w-4" />
      <span>Print / Save as PDF</span>
    </Button>
  );
}

interface TicketDateTimeProps {
  startsAt: string | null;
  endsAt?: string | null;
  eventTimezoneLabel?: string;
}

const emptySubscribe = () => () => {};

export function TicketDateTime({
  startsAt,
  endsAt,
  eventTimezoneLabel = "Event Time",
}: TicketDateTimeProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!startsAt) {
    return <span className="text-muted-foreground">Date & Time TBD</span>;
  }

  const startDate = new Date(startsAt);
  const endDate = endsAt ? new Date(endsAt) : null;

  // Fallback SSR date formatting
  const ssrFormatted = startDate.toUTCString();

  if (!isClient) {
    return <span className="text-muted-foreground">{ssrFormatted} (UTC)</span>;
  }

  const localStartsFormatted = startDate.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const localEndsFormatted = endDate
    ? endDate.toLocaleString(undefined, {
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      })
    : null;

  return (
    <div className="space-y-0.5">
      <p className="font-medium text-foreground">
        {localStartsFormatted}
        {localEndsFormatted ? ` – ${localEndsFormatted}` : ""}
      </p>
      <p className="text-xs text-muted-foreground">
        Your local time zone • Event Time Zone:{" "}
        <span className="font-semibold text-foreground/80">{eventTimezoneLabel}</span>
      </p>
    </div>
  );
}

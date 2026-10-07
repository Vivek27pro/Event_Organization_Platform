"use client";

import { useState } from "react";
import { GuestStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { respondToPersonalRsvpAction } from "@/features/guests/actions";
import { CheckCircle2, XCircle, Users, Calendar, MapPin, Video, Loader2 } from "lucide-react";

interface RsvpPersonalFormProps {
  token: string;
  guestName: string;
  initialStatus: GuestStatus;
  initialPartySize: number;
  initialNotes: string | null;
  eventName: string;
  startsAt: string | null;
  venueName: string | null;
  address: string | null;
  initialMeetingUrl: string | null;
}

export function RsvpPersonalForm({
  token,
  guestName,
  initialStatus,
  initialPartySize,
  initialNotes,
  eventName,
  startsAt,
  venueName,
  address,
  initialMeetingUrl,
}: RsvpPersonalFormProps) {
  const [status, setStatus] = useState<GuestStatus>(initialStatus);
  const [partySize, setPartySize] = useState(initialPartySize || 1);
  const [notes, setNotes] = useState(initialNotes || "");
  const [meetingUrl, setMeetingUrl] = useState<string | null>(initialMeetingUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  async function handleSubmit(chosenStatus: "CONFIRMED" | "DECLINED") {
    setLoading(true);
    setError(null);
    setSubmittedMessage(null);

    try {
      const res = await respondToPersonalRsvpAction(
        {
          token,
          status: chosenStatus,
          partySize: chosenStatus === "CONFIRMED" ? Number(partySize) : 1,
          notes: notes.trim() || null,
        },
        "client-rsvp"
      );

      if (!res.success) {
        setError(res.error || "Failed to update RSVP.");
        setLoading(false);
        return;
      }

      setStatus(chosenStatus);
      if (res.meetingUrl) {
        setMeetingUrl(res.meetingUrl);
      } else if (chosenStatus === "DECLINED") {
        setMeetingUrl(null);
      }

      setSubmittedMessage(
        chosenStatus === "CONFIRMED"
          ? "Thank you! Your attendance has been confirmed."
          : "We have recorded that you cannot make it. Thank you for letting us know!"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred.");
    } finally {
      setLoading(false);
    }
  }

  const formattedDate = startsAt
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
      }).format(new Date(startsAt))
    : "Date to be announced";

  return (
    <div className="w-full max-w-lg mx-auto rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl space-y-6">
      {/* Event Header */}
      <div className="space-y-2 border-b border-border pb-5">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          Event Invitation
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{eventName}</h1>

        <div className="space-y-1.5 pt-2 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary shrink-0" />
            <span>{formattedDate}</span>
          </div>

          {(venueName || address) && (
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                {venueName} {address ? `· ${address}` : ""}
              </span>
            </div>
          )}

          {status === "CONFIRMED" && meetingUrl && (
            <div className="flex items-center gap-2 text-primary font-medium pt-1">
              <Video className="h-4 w-4 shrink-0" />
              <a
                href={meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:underline truncate"
              >
                Join Online Meeting →
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Guest Personalized Greeting */}
      <div className="rounded-xl bg-muted/40 p-4 border border-border flex items-center justify-between">
        <div>
          <span className="text-xs text-muted-foreground block">Invited Guest</span>
          <span className="text-base font-semibold text-foreground">{guestName}</span>
        </div>
        <div>
          {status === "CONFIRMED" ? (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
              Confirmed
            </Badge>
          ) : status === "DECLINED" ? (
            <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
              Declined
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              Awaiting Reply
            </Badge>
          )}
        </div>
      </div>

      {submittedMessage && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{submittedMessage}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive flex items-center gap-2">
          <XCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form Controls */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="party-size" className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>Total Attendees (including you)</span>
          </Label>
          <Input
            id="party-size"
            type="number"
            min={1}
            max={20}
            value={partySize}
            onChange={(e) =>
              setPartySize(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))
            }
            disabled={loading}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Note for the host (Optional)</Label>
          <textarea
            id="notes"
            rows={2}
            placeholder="Dietary preferences, accessibility needs, or a congratulatory message..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={loading}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSubmit("DECLINED")}
            disabled={loading}
            className="border-border text-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Decline"}
          </Button>

          <Button
            type="button"
            onClick={() => handleSubmit("CONFIRMED")}
            disabled={loading}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Attendance"}
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground pt-1">
          You can return to this page anytime to update your response.
        </p>
      </div>
    </div>
  );
}

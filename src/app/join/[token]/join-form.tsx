"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { registerViaGeneralJoinAction } from "@/features/guests/actions";
import { CheckCircle2, AlertCircle, Calendar, MapPin, Loader2 } from "lucide-react";

interface JoinFormProps {
  token: string;
  eventName: string;
  startsAt: string | null;
  venueName: string | null;
  address: string | null;
  isFull: boolean;
}

export function JoinForm({
  token,
  eventName,
  startsAt,
  venueName,
  address,
  isFull,
}: JoinFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await registerViaGeneralJoinAction(
        {
          token,
          name,
          email,
          phone: phone.trim() || null,
          partySize: Number(partySize),
          notes: notes.trim() || null,
        },
        "client-join"
      );

      if (!res.success) {
        setError(res.error || "Failed to complete registration.");
        setLoading(false);
        return;
      }

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-lg mx-auto rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl space-y-6">
      {/* Event Header */}
      <div className="space-y-2 border-b border-border pb-5">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          Event Registration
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
        </div>
      </div>

      {success ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-6 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-foreground">You&apos;re Registered!</h2>
          <p className="text-sm text-muted-foreground">
            Thank you for signing up for <span className="font-semibold text-foreground">{eventName}</span>.
            We look forward to seeing you there!
          </p>
        </div>
      ) : isFull ? (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-6 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Event is Full</h2>
          <p className="text-sm text-muted-foreground">
            Registration is currently closed because this event has reached its maximum attendee capacity.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="join-name">
              Full Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="join-name"
              placeholder="e.g. Maya Lin"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="join-email">
              Email Address <span className="text-destructive">*</span>
            </Label>
            <Input
              id="join-email"
              type="email"
              placeholder="maya@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="join-phone">Phone Number (Optional)</Label>
              <Input
                id="join-phone"
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="join-partysize">Party Size (1 - 20)</Label>
              <Input
                id="join-partysize"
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="join-notes">Special Requests / Notes (Optional)</Label>
            <textarea
              id="join-notes"
              rows={2}
              placeholder="Dietary preferences, accessibility needs, or comments..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={loading}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <Button type="submit" className="w-full mt-2" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Complete Registration
          </Button>
        </form>
      )}
    </div>
  );
}

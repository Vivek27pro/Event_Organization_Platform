"use client";

import { useState } from "react";
import { GuestStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createGuestAction, updateGuestAction } from "@/features/guests/actions";
import { Loader2 } from "lucide-react";

export interface GuestData {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  partySize: number;
  status: GuestStatus;
  notes: string | null;
}

interface GuestDialogProps {
  eventId: string;
  guest?: GuestData | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface GuestFormContentProps {
  eventId: string;
  guest?: GuestData | null;
  onClose: () => void;
  onSuccess: () => void;
}

function GuestFormContent({
  eventId,
  guest,
  onClose,
  onSuccess,
}: GuestFormContentProps) {
  const [name, setName] = useState(guest?.name || "");
  const [email, setEmail] = useState(guest?.email || "");
  const [phone, setPhone] = useState(guest?.phone || "");
  const [partySize, setPartySize] = useState(guest?.partySize || 1);
  const [status, setStatus] = useState<GuestStatus>(guest?.status || GuestStatus.INVITED);
  const [notes, setNotes] = useState(guest?.notes || "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (guest) {
        const res = await updateGuestAction({
          id: guest.id,
          eventId,
          name,
          email: email.trim() || null,
          phone: phone.trim() || null,
          partySize: Number(partySize),
          status,
          notes: notes.trim() || null,
        });

        if (!res.success) {
          setError(res.error || "Failed to update guest");
          setLoading(false);
          return;
        }
      } else {
        const res = await createGuestAction({
          eventId,
          name,
          email: email.trim() || null,
          phone: phone.trim() || null,
          partySize: Number(partySize),
          status,
          notes: notes.trim() || null,
        });

        if (!res.success) {
          setError(res.error || "Failed to add guest");
          setLoading(false);
          return;
        }
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-2xl space-y-5">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-lg font-semibold text-foreground">
          {guest ? "Edit Guest" : "Add Guest"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          ✕
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="guest-name">
            Full Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="guest-name"
            placeholder="e.g. Eleanor Vance"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={loading}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="guest-email">Email Address</Label>
            <Input
              id="guest-email"
              type="email"
              placeholder="eleanor@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guest-phone">Phone Number</Label>
            <Input
              id="guest-phone"
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={loading}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="guest-partysize">Party Size (1 - 20)</Label>
            <Input
              id="guest-partysize"
              type="number"
              min={1}
              max={20}
              value={partySize}
              onChange={(e) => setPartySize(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guest-status">RSVP Status</Label>
            <select
              id="guest-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as GuestStatus)}
              disabled={loading}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value={GuestStatus.INVITED}>Invited</option>
              <option value={GuestStatus.REGISTERED}>Registered</option>
              <option value={GuestStatus.CONFIRMED}>Confirmed</option>
              <option value={GuestStatus.DECLINED}>Declined</option>
              <option value={GuestStatus.ATTENDED}>Attended</option>
              <option value={GuestStatus.NO_SHOW}>No Show</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="guest-notes">Internal Notes (Optional)</Label>
          <textarea
            id="guest-notes"
            rows={2}
            placeholder="e.g. VIP guest, dietary preferences, seating notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={loading}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {guest ? "Save Changes" : "Add Guest"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function GuestDialog({
  eventId,
  guest,
  isOpen,
  onClose,
  onSuccess,
}: GuestDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <GuestFormContent
        key={guest?.id || "new-guest"}
        eventId={eventId}
        guest={guest}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </div>
  );
}

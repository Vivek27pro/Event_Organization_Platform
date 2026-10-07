"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteGuestAction } from "@/features/guests/actions";
import { Loader2, AlertTriangle } from "lucide-react";

interface GuestDeleteDialogProps {
  guestId: string;
  guestName: string;
  eventId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function GuestDeleteDialog({
  guestId,
  guestName,
  eventId,
  isOpen,
  onClose,
  onSuccess,
}: GuestDeleteDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleDelete() {
    setLoading(true);
    setError(null);

    try {
      const res = await deleteGuestAction(guestId, eventId);
      if (!res.success) {
        setError(res.error || "Failed to remove guest");
        setLoading(false);
        return;
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove guest");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3 text-destructive">
          <div className="rounded-full bg-destructive/10 p-2">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Remove Guest</h2>
        </div>

        <p className="text-sm text-muted-foreground">
          Are you sure you want to remove <span className="font-semibold text-foreground">{guestName}</span> from the guest list?
          This action will also revoke any generated invitation links.
        </p>

        {error && (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Remove Guest
          </Button>
        </div>
      </div>
    </div>
  );
}

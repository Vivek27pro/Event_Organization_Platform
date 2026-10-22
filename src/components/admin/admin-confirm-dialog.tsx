"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertCircle, Loader2 } from "lucide-react";

interface AdminConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  actionLabel: string;
  variant?: "destructive" | "default";
  requiresReason?: boolean;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => Promise<{ success: boolean; error?: string }>;
}

export function AdminConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  actionLabel,
  variant = "default",
  requiresReason = true,
  reasonPlaceholder = "Provide a detailed justification for this administrative action (3-200 characters)...",
  onConfirm,
}: AdminConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedReason = reason.trim();
  const isReasonValid = !requiresReason || (trimmedReason.length >= 3 && trimmedReason.length <= 200);

  const handleConfirm = async () => {
    if (requiresReason && !isReasonValid) {
      setError("Reason must be between 3 and 200 characters.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await onConfirm(trimmedReason);
      if (!res.success) {
        setError(res.error || "Action failed. Please try again.");
      } else {
        setReason("");
        onOpenChange(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!loading) {
          setError(null);
          setReason("");
          onOpenChange(open);
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {variant === "destructive" && (
              <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
            )}
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground pt-1">
            {description}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {requiresReason && (
          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="admin-action-reason" className="text-xs font-semibold">
                Administrative Reason <span className="text-destructive">*</span>
              </Label>
              <span className={`text-[11px] ${trimmedReason.length > 200 ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                {trimmedReason.length} / 200
              </span>
            </div>
            <Textarea
              id="admin-action-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              rows={3}
              maxLength={200}
              className="resize-none text-sm"
              disabled={loading}
            />
            <p className="text-[11px] text-muted-foreground">
              Required for the platform audit log. Do not include personal passwords or secrets.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={variant}
            onClick={handleConfirm}
            disabled={loading || (requiresReason && !isReasonValid)}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              actionLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

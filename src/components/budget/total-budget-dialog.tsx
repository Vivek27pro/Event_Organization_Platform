"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  rupeesToPaise,
  paiseToRupees,
  MAX_AMOUNT_RUPEES,
} from "@/features/vendors/schemas";
import { updateEventTotalBudgetAction } from "@/features/vendors/actions";
import { Loader2, AlertCircle } from "lucide-react";

interface TotalBudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  currentBudgetPaise: number | null;
  onSuccess?: () => void;
}

export function TotalBudgetDialog({
  open,
  onOpenChange,
  eventId,
  currentBudgetPaise,
  onSuccess,
}: TotalBudgetDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <TotalBudgetDialogForm
            eventId={eventId}
            currentBudgetPaise={currentBudgetPaise}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TotalBudgetDialogForm({
  eventId,
  currentBudgetPaise,
  onClose,
  onSuccess,
}: {
  eventId: string;
  currentBudgetPaise: number | null;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [budgetRupees, setBudgetRupees] = useState(
    currentBudgetPaise !== null && currentBudgetPaise !== undefined
      ? String(paiseToRupees(currentBudgetPaise))
      : ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanInput = budgetRupees.trim();
    let totalBudgetPaise: number | null = null;

    if (cleanInput) {
      totalBudgetPaise = rupeesToPaise(cleanInput);
      if (totalBudgetPaise < 0) {
        setError("Total budget cannot be negative");
        return;
      }
      if (totalBudgetPaise > MAX_AMOUNT_RUPEES * 100) {
        setError("Total budget cannot exceed ₹1,00,00,000 (1 crore)");
        return;
      }
    }

    setLoading(true);

    try {
      const res = await updateEventTotalBudgetAction({
        eventId,
        totalBudgetPaise,
      });

      if (!res.success) {
        setError(res.error || "Failed to update total budget");
        setLoading(false);
        return;
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Update Total Event Budget</DialogTitle>
        <DialogDescription>
          Set or adjust the overall budget cap allocated for this entire event.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="total-budget">Total Event Budget (₹)</Label>
        <Input
          id="total-budget"
          type="number"
          min="0"
          step="any"
          value={budgetRupees}
          onChange={(e) => setBudgetRupees(e.target.value)}
          placeholder="e.g. 500000"
        />
        <p className="text-[11px] text-muted-foreground">
          Leave blank for no fixed budget. Max ₹1,00,00,000 (1 crore).
        </p>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Total Budget
        </Button>
      </DialogFooter>
    </form>
  );
}

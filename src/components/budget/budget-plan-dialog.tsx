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
  type BudgetCategory,
  rupeesToPaise,
  paiseToRupees,
  MAX_AMOUNT_RUPEES,
} from "@/features/vendors/schemas";
import { upsertBudgetPlanAction } from "@/features/vendors/actions";
import { Loader2, AlertCircle } from "lucide-react";

interface BudgetPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  category: BudgetCategory | null;
  currentPlannedPaise: number;
  onSuccess?: () => void;
}

const CATEGORY_NAMES: Record<BudgetCategory, string> = {
  VENUE: "Venue",
  FOOD: "Food & Beverage",
  DECORATION: "Decoration",
  ENTERTAINMENT: "Entertainment",
  MARKETING: "Marketing",
  STAFF: "Staff",
  TRANSPORT: "Transport",
  OTHER: "Other",
};

export function BudgetPlanDialog({
  open,
  onOpenChange,
  eventId,
  category,
  currentPlannedPaise,
  onSuccess,
}: BudgetPlanDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && category && (
          <BudgetPlanDialogForm
            key={category}
            eventId={eventId}
            category={category}
            currentPlannedPaise={currentPlannedPaise}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function BudgetPlanDialogForm({
  eventId,
  category,
  currentPlannedPaise,
  onClose,
  onSuccess,
}: {
  eventId: string;
  category: BudgetCategory;
  currentPlannedPaise: number;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [plannedRupees, setPlannedRupees] = useState(
    currentPlannedPaise > 0 ? String(paiseToRupees(currentPlannedPaise)) : "0"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const plannedPaise = rupeesToPaise(plannedRupees);
    if (plannedPaise < 0) {
      setError("Planned amount cannot be negative");
      return;
    }
    if (plannedPaise > MAX_AMOUNT_RUPEES * 100) {
      setError("Planned amount cannot exceed ₹1,00,00,000 (1 crore)");
      return;
    }

    setLoading(true);

    try {
      const res = await upsertBudgetPlanAction({
        eventId,
        category,
        plannedPaise,
      });

      if (!res.success) {
        setError(res.error || "Failed to update category planned budget");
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
        <DialogTitle>Set Budget: {CATEGORY_NAMES[category]}</DialogTitle>
        <DialogDescription>
          Allocate planned funding for {CATEGORY_NAMES[category]}.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="planned-amount">Planned Budget (₹)</Label>
        <Input
          id="planned-amount"
          type="number"
          min="0"
          step="any"
          value={plannedRupees}
          onChange={(e) => setPlannedRupees(e.target.value)}
          placeholder="0"
          required
        />
        <p className="text-[11px] text-muted-foreground">Max ₹1,00,00,000 (1 crore)</p>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Planned Budget
        </Button>
      </DialogFooter>
    </form>
  );
}

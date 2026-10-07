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
import { Textarea } from "@/components/ui/textarea";
import {
  type BudgetCategory,
  rupeesToPaise,
  paiseToRupees,
  MAX_AMOUNT_RUPEES,
} from "@/features/vendors/schemas";
import { createExpenseAction, updateExpenseAction } from "@/features/vendors/actions";
import { Loader2, AlertCircle } from "lucide-react";

export interface ExpenseItem {
  id: string;
  eventId: string;
  category: BudgetCategory;
  description: string;
  amountPaise: number;
  spentOn: Date | string;
  notes?: string | null;
}

interface ExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  expense?: ExpenseItem | null;
  onSuccess?: () => void;
}

export function ExpenseDialog({
  open,
  onOpenChange,
  eventId,
  expense,
  onSuccess,
}: ExpenseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <ExpenseDialogForm
            key={expense?.id || "new-expense"}
            eventId={eventId}
            expense={expense}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ExpenseDialogForm({
  eventId,
  expense,
  onClose,
  onSuccess,
}: {
  eventId: string;
  expense?: ExpenseItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const isEditing = Boolean(expense);

  const [category, setCategory] = useState<BudgetCategory>(
    expense?.category || "OTHER"
  );
  const [description, setDescription] = useState(expense?.description || "");
  const [amountRupees, setAmountRupees] = useState(
    expense ? String(paiseToRupees(expense.amountPaise)) : ""
  );
  const [spentOn, setSpentOn] = useState(
    expense?.spentOn
      ? new Date(expense.spentOn).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState(expense?.notes || "");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise <= 0) {
      setError("Amount must be greater than ₹0");
      return;
    }
    if (amountPaise > MAX_AMOUNT_RUPEES * 100) {
      setError("Amount cannot exceed ₹1,00,00,000 (1 crore)");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        eventId,
        category,
        description: description.trim(),
        amountPaise,
        spentOn: new Date(spentOn).toISOString(),
        notes: notes.trim() || null,
      };

      if (isEditing && expense) {
        const res = await updateExpenseAction({
          ...payload,
          id: expense.id,
        });
        if (!res.success) {
          setError(res.error || "Failed to update expense");
          setLoading(false);
          return;
        }
      } else {
        const res = await createExpenseAction(payload);
        if (!res.success) {
          setError(res.error || "Failed to add expense");
          setLoading(false);
          return;
        }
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
        <DialogTitle>{isEditing ? "Edit Expense" : "Record Expense"}</DialogTitle>
        <DialogDescription>
          Record an ad-hoc or direct out-of-pocket event purchase or expense.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        {/* Description */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-desc">Description *</Label>
          <Input
            id="expense-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Welcome signage printing, flower bouquets"
            required
            maxLength={200}
          />
        </div>

        {/* Category */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-cat">Budget Category *</Label>
          <select
            id="expense-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as BudgetCategory)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="VENUE">Venue</option>
            <option value="FOOD">Food & Beverage</option>
            <option value="DECORATION">Decoration</option>
            <option value="ENTERTAINMENT">Entertainment</option>
            <option value="MARKETING">Marketing</option>
            <option value="STAFF">Staff</option>
            <option value="TRANSPORT">Transport</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-amount">Amount (₹) *</Label>
          <Input
            id="expense-amount"
            type="number"
            min="0.01"
            step="any"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            placeholder="e.g. 4500"
            required
          />
          <p className="text-[11px] text-muted-foreground">Max ₹1,00,00,000 (1 crore)</p>
        </div>

        {/* Date Spent */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-date">Date Spent *</Label>
          <Input
            id="expense-date"
            type="date"
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
            required
          />
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-notes">Notes</Label>
          <Textarea
            id="expense-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receipt reference, vendor name, or payment mode..."
            rows={2}
            maxLength={1000}
          />
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEditing ? "Save Changes" : "Record Expense"}
        </Button>
      </DialogFooter>
    </form>
  );
}

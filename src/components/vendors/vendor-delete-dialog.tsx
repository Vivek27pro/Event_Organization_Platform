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
import { Loader2 } from "lucide-react";
import { deleteVendorAction } from "@/features/vendors/actions";

interface VendorDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendorId: string | null;
  vendorName: string | null;
  eventId: string;
  onSuccess?: () => void;
}

export function VendorDeleteDialog({
  open,
  onOpenChange,
  vendorId,
  vendorName,
  eventId,
  onSuccess,
}: VendorDeleteDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!vendorId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await deleteVendorAction(vendorId, eventId);
      if (!res.success) {
        setError(res.error || "Failed to delete vendor");
        setLoading(false);
        return;
      }

      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Vendor</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <span className="font-semibold text-foreground">{vendorName || "this vendor"}</span>?
            This will remove their cost records from budget calculations. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
            {error}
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
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete Vendor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

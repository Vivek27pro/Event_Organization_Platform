"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteScheduleItemAction } from "@/features/schedule/actions";
import { Loader2 } from "lucide-react";

interface ScheduleDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: { id: string; title: string; eventId: string } | null;
}

export function ScheduleDeleteDialog({
  open,
  onOpenChange,
  item,
}: ScheduleDeleteDialogProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item) return null;

  async function handleDelete() {
    if (!item) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await deleteScheduleItemAction(item.id, item.eventId);
      if (!res.success) {
        setError(res.error || "Failed to delete schedule item");
        setIsLoading(false);
        return;
      }
      onOpenChange(false);
      router.refresh();
    } catch {
      setError("An unexpected error occurred while deleting the schedule item.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Schedule Item</DialogTitle>
          <DialogDescription>
            Are you sure you want to remove &ldquo;{item.title}&rdquo; from the event schedule?
            This action will be logged in the audit history.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p className="text-sm text-destructive bg-destructive/10 p-2.5 rounded-lg">
            {error}
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                Deleting...
              </>
            ) : (
              "Delete Item"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

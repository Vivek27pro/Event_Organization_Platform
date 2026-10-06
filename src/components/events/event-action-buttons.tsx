"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteEventAction, cancelEventAction } from "@/features/events/actions";
import { Edit3, Trash2, XCircle, Loader2 } from "lucide-react";

interface EventActionButtonsProps {
  eventId: string;
  eventName: string;
  status: "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED" | string;
}

export function EventActionButtons({
  eventId,
  eventName,
  status,
}: EventActionButtonsProps) {
  const router = useRouter();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleDelete() {
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await deleteEventAction(eventId);
      if (!res.success) {
        setActionError(res.error || "Failed to delete event.");
      } else {
        setIsDeleteDialogOpen(false);
        router.push("/dashboard/events");
        router.refresh();
      }
    } catch {
      setActionError("An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCancel() {
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await cancelEventAction(eventId);
      if (!res.success) {
        setActionError(res.error || "Failed to cancel event.");
      } else {
        setIsCancelDialogOpen(false);
        router.refresh();
      }
    } catch {
      setActionError("An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {status !== "CANCELLED" && status !== "COMPLETED" && (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/events/${eventId}/edit`}>
            <Edit3 className="h-4 w-4 mr-1.5" />
            Edit
          </Link>
        </Button>
      )}

      {status === "DRAFT" && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsDeleteDialogOpen(true)}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4 mr-1.5" />
          Delete
        </Button>
      )}

      {status === "PUBLISHED" && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsCancelDialogOpen(true)}
          className="text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
        >
          <XCircle className="h-4 w-4 mr-1.5" />
          Cancel Event
        </Button>
      )}

      {/* Delete Draft Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Draft Event</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete &ldquo;{eventName}&rdquo;?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {actionError && (
            <p className="text-sm text-destructive">{actionError}</p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={isLoading}
            >
              Keep Draft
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
                "Delete Event"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Published Event Dialog */}
      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Published Event</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel &ldquo;{eventName}&rdquo;?
              Published events cannot be deleted to preserve records, but marking it cancelled will close access.
            </DialogDescription>
          </DialogHeader>

          {actionError && (
            <p className="text-sm text-destructive">{actionError}</p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsCancelDialogOpen(false)}
              disabled={isLoading}
            >
              Dismiss
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  Cancelling...
                </>
              ) : (
                "Cancel Event"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

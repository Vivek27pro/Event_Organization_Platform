"use client";

import { useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { deleteTicketTypeAction, toggleTicketTypeActiveAction } from "@/features/tickets/actions";
import { AlertCircle, AlertTriangle, Loader2 } from "lucide-react";

interface DeleteTicketTypeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketTypeId: string;
  ticketTypeName: string;
  eventId: string;
  ordersCount: number;
  isActive: boolean;
}

export function DeleteTicketTypeDialog({
  open,
  onOpenChange,
  ticketTypeId,
  ticketTypeName,
  eventId,
  ordersCount,
  isActive,
}: DeleteTicketTypeDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasOrders = ordersCount > 0;

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteTicketTypeAction(ticketTypeId, eventId);
      if (res.success) {
        onOpenChange(false);
      } else {
        setError(res.error || "Failed to delete ticket type");
      }
    });
  }

  function handleDeactivate() {
    setError(null);
    startTransition(async () => {
      const res = await toggleTicketTypeActiveAction(ticketTypeId, eventId);
      if (res.success) {
        onOpenChange(false);
      } else {
        setError(res.error || "Failed to deactivate ticket type");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <DialogTitle>
              {hasOrders ? "Cannot Delete Ticket Type" : "Delete Ticket Type"}
            </DialogTitle>
          </div>
          <DialogDescription className="pt-2">
            {hasOrders ? (
              <span>
                <strong>&ldquo;{ticketTypeName}&rdquo;</strong> cannot be deleted because{" "}
                <strong>{ordersCount} order{ordersCount > 1 ? "s have" : " has"}</strong> already been placed for it.
                To stop future registrations, please deactivate it instead.
              </span>
            ) : (
              <span>
                Are you sure you want to permanently delete <strong>&ldquo;{ticketTypeName}&rdquo;</strong>?
                This action cannot be undone.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 text-xs bg-destructive/10 border border-destructive/20 text-destructive rounded-md flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <DialogFooter className="pt-4 flex flex-col sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>

          {hasOrders ? (
            <Button
              type="button"
              variant={isActive ? "secondary" : "default"}
              onClick={handleDeactivate}
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : null}
              {isActive ? "Deactivate Instead" : "Activate Instead"}
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : null}
              Delete Ticket Type
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

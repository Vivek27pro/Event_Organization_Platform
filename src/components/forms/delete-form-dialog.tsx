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
import { deleteFormAction } from "@/features/forms/actions";
import { AlertTriangle, Loader2 } from "lucide-react";

interface DeleteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: { id: string; title: string; responseCount: number } | null;
  onSuccess?: () => void;
}

export function DeleteFormDialog({
  open,
  onOpenChange,
  form,
  onSuccess,
}: DeleteFormDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!form) return null;

  async function handleDelete() {
    if (!form) return;
    setLoading(true);
    setError(null);
    try {
      const res = await deleteFormAction(form.id);
      if (!res.success) {
        setError(res.error || "Failed to delete form");
        setLoading(false);
        return;
      }
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <span>Delete Form</span>
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to permanently delete &ldquo;<strong>{form.title}</strong>&rdquo;?
          </DialogDescription>
        </DialogHeader>

        {form.responseCount > 0 && (
          <div className="p-3 text-xs bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 rounded-lg">
            Warning: This form has <strong>{form.responseCount} recorded response{form.responseCount > 1 ? "s" : ""}</strong>. Deleting this form will permanently remove all submitted responses.
          </div>
        )}

        {error && (
          <div className="p-3 text-xs text-destructive bg-destructive/10 rounded-lg">
            {error}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete Form
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Flag, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { submitEventReportAction } from "@/features/reports/actions";
import { ReportReasonCategory } from "@prisma/client";

interface ReportEventDialogProps {
  publicSlug: string;
  eventName: string;
}

const REASON_LABELS: Record<ReportReasonCategory, string> = {
  SPAM: "Spam or commercial advertising",
  SCAM_OR_FRAUD: "Scam, phishing, or financial fraud",
  INAPPROPRIATE: "Inappropriate or offensive content",
  MISLEADING: "Misleading or deceptive information",
  OTHER: "Other safety or policy concern",
};

export function ReportEventDialog({ publicSlug, eventName }: ReportEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportReasonCategory>("SPAM");
  const [details, setDetails] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      // Reset state on close
      setDetails("");
      setHoneypot("");
      setErrorMessage(null);
      setSuccessMessage(null);
      setCategory("SPAM");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await submitEventReportAction({
        publicSlug,
        reasonCategory: category,
        details: details.trim() || undefined,
        honeypot: honeypot || undefined,
      });

      if (!result.success) {
        setErrorMessage(result.error || "Failed to submit report.");
      } else {
        setSuccessMessage(result.message || "Thank you for your report.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded"
          aria-label="Report this event to administrators"
        >
          <Flag className="h-3 w-3" />
          <span>Report this event</span>
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Flag className="h-4 w-4 text-rose-500" />
            <span>Report Event{eventName ? `: ${eventName}` : ""}</span>
          </DialogTitle>
          <DialogDescription>
            Help us maintain a safe community. Reports are confidential and reviewed by our trust & safety team.
          </DialogDescription>
        </DialogHeader>

        {successMessage ? (
          <div className="py-6 space-y-3 text-center">
            <div className="h-10 w-10 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-foreground">{successMessage}</p>
            <p className="text-xs text-muted-foreground">
              We investigate all flagged events according to platform policies.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="mt-4"
            >
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 text-xs bg-destructive/10 text-destructive rounded-lg border border-destructive/20"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="report-category">Reason for report</Label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportReasonCategory)}
                className="w-full h-10 px-3 py-2 text-sm bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring text-foreground"
              >
                {Object.entries(REASON_LABELS).map(([cat, label]) => (
                  <option key={cat} value={cat}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="report-details">Additional details (optional)</Label>
                <span className="text-[11px] text-muted-foreground">
                  {details.length}/500
                </span>
              </div>
              <Textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value.slice(0, 500))}
                placeholder="Explain what is wrong with this event..."
                rows={3}
                className="resize-none text-sm"
              />
            </div>

            {/* Anti-spam silent honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website_url_hp">Leave empty</label>
              <input
                id="website_url_hp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2 sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isPending}
                className="gap-2"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Report
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

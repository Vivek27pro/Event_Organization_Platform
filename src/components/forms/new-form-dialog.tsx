"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FORM_TEMPLATES } from "@/features/forms/templates";
import { createFormAction } from "@/features/forms/actions";
import { MAX_FORM_TITLE_LENGTH } from "@/features/forms/schemas";
import { FileText, Sparkles, Heart, Briefcase, Plus, Loader2, AlertCircle } from "lucide-react";

interface NewFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
}

export function NewFormDialog({
  open,
  onOpenChange,
  eventId,
}: NewFormDialogProps) {
  const router = useRouter();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSelectTemplate(key: string | null) {
    setSelectedTemplate(key);
    setError(null);
    if (key && FORM_TEMPLATES[key]) {
      setTitle(FORM_TEMPLATES[key].title);
      setDescription(FORM_TEMPLATES[key].description);
    } else {
      setTitle("Custom Form");
      setDescription("");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please provide a title for the form");
      return;
    }

    setLoading(true);
    try {
      const res = await createFormAction({
        eventId,
        title: trimmedTitle,
        description: description.trim() || undefined,
        templateKey: selectedTemplate || undefined,
      });

      if (!res.success || !res.formId) {
        setError(res.error || "Failed to create form");
        setLoading(false);
        return;
      }

      onOpenChange(false);
      router.push(`/dashboard/events/${eventId}/forms/${res.formId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" />
            <span>Create New Form</span>
          </DialogTitle>
          <DialogDescription>
            Start with a pre-configured template or build a customized form from scratch.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Template Cards Selection */}
        <div className="space-y-3">
          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Choose a Starting Point
          </Label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Blank Form */}
            <button
              type="button"
              onClick={() => handleSelectTemplate(null)}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTemplate === null
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <FileText className="h-4 w-4 text-primary" />
                  <span>Blank Form</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Build custom questions from scratch with zero starter fields.
                </p>
              </div>
              <span className="text-[11px] font-medium text-primary mt-2">0 fields</span>
            </button>

            {/* Basic Registration */}
            <button
              type="button"
              onClick={() => handleSelectTemplate("basic_registration")}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTemplate === "basic_registration"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <Sparkles className="h-4 w-4 text-sky-500" />
                  <span>Basic Registration</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Collect essential attendee contact info: name, email, phone.
                </p>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground mt-2">3 starter fields</span>
            </button>

            {/* Wedding Guest Form */}
            <button
              type="button"
              onClick={() => handleSelectTemplate("wedding_guest")}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTemplate === "wedding_guest"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <Heart className="h-4 w-4 text-rose-500" />
                  <span>Wedding Guest Form</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Party headcount, food preferences, accommodation, and notes.
                </p>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground mt-2">5 starter fields</span>
            </button>

            {/* Conference Registration */}
            <button
              type="button"
              onClick={() => handleSelectTemplate("conference_registration")}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTemplate === "conference_registration"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <Briefcase className="h-4 w-4 text-emerald-500" />
                  <span>Conference Registration</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Work credentials, company, job title, and session multi-selection.
                </p>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground mt-2">5 starter fields</span>
            </button>
          </div>
        </div>

        {/* Form Details inputs */}
        <form onSubmit={handleCreate} className="space-y-3 pt-2 border-t border-border mt-1">
          <div className="space-y-1.5">
            <Label htmlFor="form-title">Form Title *</Label>
            <Input
              id="form-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VIP RSVP & Dietary Form"
              required
              maxLength={MAX_FORM_TITLE_LENGTH}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="form-desc">Description / Instructions</Label>
            <Textarea
              id="form-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description shown to respondents at the top of the form..."
              rows={2}
              maxLength={1000}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create & Open Builder
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  FileText,
  Plus,
  Search,
  Pencil,
  Trash2,
  Copy,
  ExternalLink,
  MessageSquare,
  Clock,
  Check,
  AlertCircle,
  CopyCheck,
} from "lucide-react";
import { type FormStatus } from "@/features/forms/schemas";
import { duplicateFormAction } from "@/features/forms/actions";
import { NewFormDialog } from "./new-form-dialog";
import { DeleteFormDialog } from "./delete-form-dialog";

export interface FormListItem {
  id: string;
  eventId: string;
  title: string;
  description?: string | null;
  status: FormStatus;
  publicId: string;
  closesAt?: Date | string | null;
  maxResponses?: number | null;
  createdAt: Date | string;
  fieldCount: number;
  responseCount: number;
}

interface FormsListViewProps {
  eventId: string;
  forms: FormListItem[];
  canManage: boolean;
}

export function FormsListView({
  eventId,
  forms,
  canManage,
}: FormsListViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [formToDelete, setFormToDelete] = useState<{ id: string; title: string; responseCount: number } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredForms = forms.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return f.title.toLowerCase().includes(q) || (f.description && f.description.toLowerCase().includes(q));
  });

  function handleCopyLink(publicId: string, formId: string) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/f/${publicId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(formId);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  }

  async function handleDuplicate(formId: string) {
    if (duplicatingId) return;
    setDuplicatingId(formId);
    setActionError(null);
    try {
      const res = await duplicateFormAction(formId);
      if (!res.success) {
        setActionError(res.error || "Failed to duplicate form");
      } else {
        router.refresh();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Duplicate failed");
    } finally {
      setDuplicatingId(null);
    }
  }

  function getStatusBadge(status: FormStatus) {
    switch (status) {
      case "PUBLISHED":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
            Published
          </Badge>
        );
      case "CLOSED":
        return (
          <Badge variant="secondary" className="bg-muted text-muted-foreground">
            Closed
          </Badge>
        );
      case "DRAFT":
      default:
        return (
          <Badge variant="outline" className="border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10">
            Draft
          </Badge>
        );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header and Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            <span>Custom Forms</span>
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Build branded registration forms, survey questionnaires, and RSVP inquiries for this event.
          </p>
        </div>

        {canManage && (
          <Button onClick={() => setNewDialogOpen(true)} className="sm:self-start">
            <Plus className="mr-2 h-4 w-4" />
            New Form
          </Button>
        )}
      </div>

      {actionError && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search Filter */}
      {forms.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search forms by title or description..."
            className="pl-9"
          />
        </div>
      )}

      {/* Forms List or Empty State */}
      {filteredForms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-base font-semibold text-foreground">
            {forms.length === 0 ? "No forms yet" : "No forms match your search"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {forms.length === 0
              ? "Create registration links, survey questions, or meal preference questionnaires for your attendees."
              : "Try adjusting your search keywords."}
          </p>
          {canManage && forms.length === 0 && (
            <Button onClick={() => setNewDialogOpen(true)} className="mt-6">
              <Plus className="mr-2 h-4 w-4" />
              Create First Form
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredForms.map((form) => {
            const isCopied = copiedId === form.id;
            const isDuplicating = duplicatingId === form.id;

            return (
              <div
                key={form.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs hover:border-primary/40 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-foreground text-base truncate">
                        {form.title}
                      </h4>
                      {form.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {form.description}
                        </p>
                      )}
                    </div>
                    {getStatusBadge(form.status)}
                  </div>

                  {/* Metrics & Meta */}
                  <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1 font-medium text-foreground">
                      <MessageSquare className="h-3.5 w-3.5 text-primary" />
                      <span>{form.responseCount} {form.responseCount === 1 ? "response" : "responses"}</span>
                    </span>
                    <span>•</span>
                    <span>{form.fieldCount} {form.fieldCount === 1 ? "field" : "fields"}</span>
                    {form.maxResponses && (
                      <>
                        <span>•</span>
                        <span>Max {form.maxResponses}</span>
                      </>
                    )}
                  </div>

                  {form.closesAt && (
                    <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Closes {new Date(form.closesAt).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="pt-5 mt-4 border-t border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {/* Responses View */}
                    <Link href={`/dashboard/events/${eventId}/forms/${form.id}/responses`}>
                      <Button variant="ghost" size="sm" className="h-8 text-xs px-2.5">
                        <MessageSquare className="h-3.5 w-3.5 mr-1" />
                        Responses
                      </Button>
                    </Link>

                    {/* Copy Link */}
                    {form.status === "PUBLISHED" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs px-2"
                        title="Copy Public Form URL"
                        onClick={() => handleCopyLink(form.publicId, form.id)}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}

                    {/* Public preview in new tab */}
                    {form.status === "PUBLISHED" && (
                      <a
                        href={`/f/${form.publicId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                        title="Open Public Link"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {canManage && (
                      <>
                        <Link href={`/dashboard/events/${eventId}/forms/${form.id}`}>
                          <Button variant="outline" size="sm" className="h-8 text-xs px-2.5">
                            <Pencil className="h-3.5 w-3.5 mr-1" />
                            Edit
                          </Button>
                        </Link>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                          title="Duplicate Form"
                          disabled={isDuplicating}
                          onClick={() => handleDuplicate(form.id)}
                        >
                          <CopyCheck className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                          title="Delete Form"
                          onClick={() =>
                            setFormToDelete({
                              id: form.id,
                              title: form.title,
                              responseCount: form.responseCount,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Form Dialog */}
      <NewFormDialog
        open={newDialogOpen}
        onOpenChange={setNewDialogOpen}
        eventId={eventId}
      />

      {/* Delete Form Dialog */}
      <DeleteFormDialog
        open={Boolean(formToDelete)}
        onOpenChange={(open) => !open && setFormToDelete(null)}
        form={formToDelete}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MessageSquare,
  ArrowLeft,
  Search,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Eye,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { deleteFormResponseAction } from "@/features/forms/actions";
import { type FormStatus, type FieldSnapshotItem } from "@/features/forms/schemas";

export interface ResponseRecord {
  id: string;
  formId: string;
  answers: Record<string, unknown>;
  fieldsSnapshot: FieldSnapshotItem[];
  submittedAt: Date | string;
}

interface ResponsesViewProps {
  eventId: string;
  form: {
    id: string;
    title: string;
    status: FormStatus;
    publicId: string;
    maxResponses?: number | null;
  };
  responses: ResponseRecord[];
  canManage: boolean;
}

const PAGE_SIZE = 50;

export function ResponsesView({
  eventId,
  form,
  responses,
  canManage,
}: ResponsesViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);

  // Detail view modal
  const [activeResponse, setActiveResponse] = useState<ResponseRecord | null>(null);

  // Delete response modal
  const [responseToDelete, setResponseToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Filter responses
  const filteredResponses = responses.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    // Search answers
    return Object.values(r.answers).some((val) => {
      if (val === null || val === undefined) return false;
      if (Array.isArray(val)) return val.some((v) => String(v).toLowerCase().includes(q));
      return String(val).toLowerCase().includes(q);
    });
  });

  const totalPages = Math.max(1, Math.ceil(filteredResponses.length / PAGE_SIZE));
  const paginatedResponses = filteredResponses.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  function handleCopyPublicLink() {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/f/${form.publicId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleDeleteResponse() {
    if (!responseToDelete) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await deleteFormResponseAction({
        formId: form.id,
        responseId: responseToDelete,
      });

      if (!res.success) {
        setDeleteError(res.error || "Failed to delete response");
        setDeleting(false);
        return;
      }

      setResponseToDelete(null);
      if (activeResponse?.id === responseToDelete) {
        setActiveResponse(null);
      }
      router.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Error deleting response");
    } finally {
      setDeleting(false);
    }
  }

  // Derive columns from the first few snapshots or union of all snapshots
  const columns: FieldSnapshotItem[] =
    responses.length > 0 && Array.isArray(responses[0].fieldsSnapshot)
      ? responses[0].fieldsSnapshot.slice(0, 4) // Show first 4 fields in table
      : [];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <Link
            href={`/dashboard/events/${eventId}/forms`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to All Forms</span>
          </Link>
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
              {form.title} — Responses
            </h2>
            <Badge variant="outline">
              {responses.length} {responses.length === 1 ? "entry" : "entries"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {form.status === "PUBLISHED" && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyPublicLink}
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 mr-1.5 text-emerald-600" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1.5" />
                  <span>Copy Link</span>
                </>
              )}
            </Button>
          )}

          <Link href={`/dashboard/events/${eventId}/forms/${form.id}`}>
            <Button variant="outline" size="sm">
              Edit Form
            </Button>
          </Link>
        </div>
      </div>

      {/* Search Bar */}
      {responses.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search responses by any field answer..."
            className="pl-9"
          />
        </div>
      )}

      {/* Empty State */}
      {responses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-base font-semibold text-foreground">
            No responses yet
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {form.status === "PUBLISHED"
              ? "Share the public form link with your attendees to collect answers."
              : "This form is currently in Draft status. Publish it to start collecting answers."}
          </p>
          {form.status === "PUBLISHED" && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button onClick={handleCopyPublicLink}>
                <Copy className="mr-2 h-4 w-4" />
                {copiedLink ? "Link Copied!" : "Copy Public Link"}
              </Button>
              <a
                href={`/f/${form.publicId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center h-9 px-3 rounded-md text-sm border border-input hover:bg-muted"
              >
                <ExternalLink className="mr-1.5 h-4 w-4" />
                Test Form
              </a>
            </div>
          )}
        </div>
      ) : filteredResponses.length === 0 ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          No responses match your search keywords.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Responses Table */}
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Submitted At</th>
                    {columns.map((c) => (
                      <th key={c.id} className="py-3 px-4">
                        {c.label}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedResponses.map((r, idx) => {
                    const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr
                        key={r.id}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-3 px-4 text-xs font-mono text-muted-foreground">
                          {rowNumber}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(r.submittedAt).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>

                        {columns.map((c) => {
                          const val = r.answers[c.id];
                          let displayVal = "—";
                          if (val !== undefined && val !== null) {
                            if (Array.isArray(val)) {
                              displayVal = val.join(", ");
                            } else {
                              displayVal = String(val);
                            }
                          }
                          return (
                            <td
                              key={c.id}
                              className="py-3 px-4 text-xs font-medium text-foreground max-w-[200px] truncate"
                            >
                              {displayVal}
                            </td>
                          );
                        })}

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => setActiveResponse(r)}
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              View
                            </Button>

                            {canManage && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                title="Delete response"
                                onClick={() => setResponseToDelete(r.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls (50 per page) */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1} to{" "}
                {Math.min(page * PAGE_SIZE, filteredResponses.length)} of{" "}
                {filteredResponses.length} entries
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                  Previous
                </Button>
                <span className="px-2 font-medium text-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAIL MODAL FOR A SINGLE RESPONSE */}
      <Dialog
        open={Boolean(activeResponse)}
        onOpenChange={(open) => !open && setActiveResponse(null)}
      >
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Response Details</DialogTitle>
            <DialogDescription>
              Submitted on{" "}
              {activeResponse &&
                new Date(activeResponse.submittedAt).toLocaleString(undefined, {
                  dateStyle: "full",
                  timeStyle: "medium",
                })}
            </DialogDescription>
          </DialogHeader>

          {activeResponse && (
            <div className="space-y-4 py-2">
              {activeResponse.fieldsSnapshot.map((field) => {
                const answer = activeResponse.answers[field.id];
                let display = "—";
                if (answer !== undefined && answer !== null) {
                  if (Array.isArray(answer)) {
                    display = answer.join(", ");
                  } else {
                    display = String(answer);
                  }
                }

                return (
                  <div
                    key={field.id}
                    className="p-3 rounded-lg border border-border bg-muted/20 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                      <span>{field.label}</span>
                      <span className="text-[10px] uppercase font-mono">{field.type}</span>
                    </div>
                    <p className="text-sm font-medium text-foreground whitespace-pre-line">
                      {display}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            {canManage && activeResponse && (
              <Button
                variant="destructive"
                onClick={() => setResponseToDelete(activeResponse.id)}
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                Delete
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setActiveResponse(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRM DELETE RESPONSE MODAL */}
      <Dialog
        open={Boolean(responseToDelete)}
        onOpenChange={(open) => !open && setResponseToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <span>Delete Response</span>
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this submission? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {deleteError && (
            <div className="p-3 text-xs text-destructive bg-destructive/10 rounded-lg">
              {deleteError}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setResponseToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteResponse}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Response
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

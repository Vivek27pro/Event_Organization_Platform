"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { AlertCircle, Loader2, Pencil } from "lucide-react";
import { updateDocumentAction } from "@/features/documents/actions";
import type { DocumentCategory } from "@prisma/client";

interface VendorOption {
  id: string;
  name: string;
}

export interface DocumentItem {
  id: string;
  eventId: string;
  vendorId: string | null;
  title: string;
  category: DocumentCategory;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date | string;
  uploadedBy?: { id: string; name: string | null; email: string } | null;
  vendor?: { id: string; name: string } | null;
}

interface EditDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: DocumentItem | null;
  vendors?: VendorOption[];
  canManageVendors?: boolean;
  onSuccess?: () => void;
}

const ALL_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: "CONTRACT", label: "Contract" },
  { value: "INVOICE", label: "Invoice" },
  { value: "AGREEMENT", label: "Agreement" },
  { value: "PLAN", label: "Plan / Blueprint" },
  { value: "PERMIT", label: "Permit / License" },
  { value: "IMAGE", label: "Image / Photo" },
  { value: "OTHER", label: "Other" },
];

export function EditDocumentDialog({
  open,
  onOpenChange,
  document,
  vendors = [],
  canManageVendors = false,
  onSuccess,
}: EditDocumentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && document && (
          <EditDocumentDialogForm
            key={document.id}
            document={document}
            vendors={vendors}
            canManageVendors={canManageVendors}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditDocumentDialogForm({
  document,
  vendors,
  canManageVendors,
  onClose,
  onSuccess,
}: {
  document: DocumentItem;
  vendors: VendorOption[];
  canManageVendors: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(document.title);
  const [category, setCategory] = useState<DocumentCategory>(document.category);
  const [vendorId, setVendorId] = useState<string>(document.vendorId || "none");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await updateDocumentAction({
        documentId: document.id,
        title: title.trim(),
        category,
        vendorId: vendorId === "none" ? null : vendorId,
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to update document");
      }

      onClose();
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      setError((err as Error).message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Pencil className="h-5 w-5 text-primary" />
          <span>Edit Document</span>
        </DialogTitle>
        <DialogDescription>
          Update document title, classification category, or vendor relationship.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 flex items-start gap-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="edit-doc-title" className="text-sm font-semibold">
            Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="edit-doc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            disabled={loading}
          />
        </div>

        {/* Category */}
        <div className="space-y-1.5">
          <Label htmlFor="edit-doc-category" className="text-sm font-semibold">
            Category <span className="text-destructive">*</span>
          </Label>
          <select
            id="edit-doc-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
            disabled={loading}
            className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {ALL_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Vendor */}
        {canManageVendors && vendors.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="edit-doc-vendor" className="text-sm font-semibold">
              Link to Vendor <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
            </Label>
            <select
              id="edit-doc-vendor"
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              disabled={loading}
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="none">None / General</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

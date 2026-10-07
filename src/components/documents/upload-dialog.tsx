"use client";

import { useState, useRef } from "react";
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
import { AlertCircle, Loader2, UploadCloud, FileText } from "lucide-react";
import type { DocumentCategory } from "@prisma/client";

interface VendorOption {
  id: string;
  name: string;
}

interface UploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  vendors?: VendorOption[];
  canManageVendors?: boolean;
  userRole?: string | null;
  defaultVendorId?: string | null;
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

const FINANCE_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: "CONTRACT", label: "Contract" },
  { value: "INVOICE", label: "Invoice" },
  { value: "AGREEMENT", label: "Agreement" },
];

export function UploadDialog({
  open,
  onOpenChange,
  eventId,
  vendors = [],
  canManageVendors = false,
  userRole,
  defaultVendorId = null,
  onSuccess,
}: UploadDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <UploadDialogForm
            key={defaultVendorId || "new-upload"}
            eventId={eventId}
            vendors={vendors}
            canManageVendors={canManageVendors}
            userRole={userRole}
            defaultVendorId={defaultVendorId}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function UploadDialogForm({
  eventId,
  vendors,
  canManageVendors,
  userRole,
  defaultVendorId,
  onClose,
  onSuccess,
}: {
  eventId: string;
  vendors: VendorOption[];
  canManageVendors: boolean;
  userRole?: string | null;
  defaultVendorId: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isFinance = userRole === "FINANCE";
  const availableCategories = isFinance ? FINANCE_CATEGORIES : ALL_CATEGORIES;

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory>(
    isFinance ? "CONTRACT" : "OTHER"
  );
  const [vendorId, setVendorId] = useState<string>(defaultVendorId || "none");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setSelectedFile(file);

    // Auto-fill title from filename if title is blank or unmodified
    const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf(".")) || file.name;
    if (!title.trim()) {
      setTitle(nameWithoutExt.slice(0, 120));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a file to upload.");
      return;
    }

    if (!title.trim()) {
      setError("Document title is required.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title.trim());
      formData.append("category", category);
      if (vendorId && vendorId !== "none") {
        formData.append("vendorId", vendorId);
      }

      const res = await fetch(`/api/events/${eventId}/documents/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }

      onClose();
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      setError((err as Error).message || "An unexpected error occurred during upload.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <UploadCloud className="h-5 w-5 text-primary" />
          <span>Upload Document</span>
        </DialogTitle>
        <DialogDescription>
          Securely upload contracts, invoices, agreements, or plans for this event.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 flex items-start gap-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        {/* File Picker */}
        <div className="space-y-2">
          <Label htmlFor="doc-file" className="text-sm font-semibold">
            Select File <span className="text-destructive">*</span>
          </Label>
          <div className="border-2 border-dashed border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors bg-muted/20">
            <input
              ref={fileInputRef}
              id="doc-file"
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.txt,.csv"
              onChange={handleFileChange}
              disabled={loading}
            />
            {selectedFile ? (
              <div className="flex items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-6 w-6 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  disabled={loading}
                >
                  Change
                </Button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer space-y-1.5 py-2"
              >
                <UploadCloud className="h-8 w-8 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium text-foreground">
                  Click to browse or choose a file
                </p>
                <p className="text-xs text-muted-foreground">
                  Allowed: PDF, PNG, JPG, WEBP, DOCX, XLSX, TXT, CSV (max 10 MB)
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="doc-title" className="text-sm font-semibold">
            Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="doc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Master Catering Agreement 2026"
            maxLength={120}
            required
            disabled={loading}
          />
        </div>

        {/* Category */}
        <div className="space-y-1.5">
          <Label htmlFor="doc-category" className="text-sm font-semibold">
            Category <span className="text-destructive">*</span>
          </Label>
          <select
            id="doc-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
            disabled={loading}
            className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {availableCategories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          {isFinance && (
            <p className="text-xs text-muted-foreground">
              Finance role is authorized for Contract, Invoice, and Agreement documents only.
            </p>
          )}
        </div>

        {/* Optional Vendor */}
        {canManageVendors && vendors.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="doc-vendor" className="text-sm font-semibold">
              Link to Vendor <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
            </Label>
            <select
              id="doc-vendor"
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
          <Button type="submit" disabled={loading || !selectedFile}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Uploading..." : "Upload File"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

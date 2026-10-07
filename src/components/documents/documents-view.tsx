"use client";

import { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Files,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  FileText,
  FileCheck,
  Receipt,
  FileSpreadsheet,
  FileImage,
  Store,
  Calendar,
  User,
  HardDrive,
} from "lucide-react";
import type { DocumentCategory } from "@prisma/client";
import { UploadDialog } from "./upload-dialog";
import { EditDocumentDialog, type DocumentItem } from "./edit-document-dialog";
import { DeleteDocumentDialog } from "./delete-document-dialog";

interface VendorOption {
  id: string;
  name: string;
}

interface DocumentsViewProps {
  eventId: string;
  initialDocuments: DocumentItem[];
  vendors: VendorOption[];
  canManage: boolean; // OWNER / MANAGER
  canUpload: boolean; // OWNER, MANAGER, FINANCE
  canViewVendors: boolean;
  userRole?: string | null;
  totalStorageBytes: number;
}

const CATEGORY_META: Record<
  DocumentCategory,
  { label: string; badgeClass: string; icon: typeof FileText }
> = {
  CONTRACT: {
    label: "Contract",
    badgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/20",
    icon: FileCheck,
  },
  INVOICE: {
    label: "Invoice",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    icon: Receipt,
  },
  AGREEMENT: {
    label: "Agreement",
    badgeClass: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/20",
    icon: FileText,
  },
  PLAN: {
    label: "Plan",
    badgeClass: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
    icon: FileSpreadsheet,
  },
  PERMIT: {
    label: "Permit",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20",
    icon: FileCheck,
  },
  IMAGE: {
    label: "Image",
    badgeClass: "bg-pink-500/15 text-pink-700 dark:text-pink-400 border-pink-500/20",
    icon: FileImage,
  },
  OTHER: {
    label: "Other",
    badgeClass: "bg-muted text-muted-foreground border-border",
    icon: FileText,
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  if (parts.length <= 1) return "FILE";
  return parts.pop()?.toUpperCase() || "FILE";
}

export function DocumentsView({
  eventId,
  initialDocuments,
  vendors,
  canManage,
  canUpload,
  canViewVendors,
  userRole,
  totalStorageBytes,
}: DocumentsViewProps) {
  const searchParams = useSearchParams();
  const urlVendorId = searchParams.get("vendorId");
  const urlAutoUpload = searchParams.get("upload") === "1";

  const [documents] = useState<DocumentItem[]>(initialDocuments);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [vendorFilter, setVendorFilter] = useState<string>(
    urlVendorId && vendors.some((v) => v.id === urlVendorId) ? urlVendorId : "ALL"
  );

  // Dialog states
  const [uploadOpen, setUploadOpen] = useState(urlAutoUpload);
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<{ id: string; title: string } | null>(
    null
  );

  const maxQuotaBytes = 200 * 1024 * 1024; // 200 MB
  const quotaUsedPercent = Math.min(
    100,
    Math.round((totalStorageBytes / maxQuotaBytes) * 100)
  );

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesTitle = doc.title.toLowerCase().includes(q);
        const matchesFilename = doc.originalFilename.toLowerCase().includes(q);
        const matchesVendor = doc.vendor?.name.toLowerCase().includes(q) || false;
        if (!matchesTitle && !matchesFilename && !matchesVendor) return false;
      }

      // Category filter
      if (categoryFilter !== "ALL" && doc.category !== categoryFilter) {
        return false;
      }

      // Vendor filter
      if (vendorFilter !== "ALL") {
        if (vendorFilter === "UNLINKED") {
          if (doc.vendorId !== null) return false;
        } else if (doc.vendorId !== vendorFilter) {
          return false;
        }
      }

      return true;
    });
  }, [documents, search, categoryFilter, vendorFilter]);

  return (
    <div className="space-y-6">
      {/* Storage and Header Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card/60 p-4 sm:p-5 rounded-2xl border border-border shadow-xs">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Files className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Documents & Files</h2>
            <Badge variant="secondary" className="text-xs">
              {documents.length} / 50 files
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <HardDrive className="h-3.5 w-3.5" />
            <span>
              {formatFileSize(totalStorageBytes)} of 200 MB used ({quotaUsedPercent}%)
            </span>
          </div>
          <div className="w-full sm:w-64 bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                quotaUsedPercent >= 90
                  ? "bg-amber-500"
                  : quotaUsedPercent >= 100
                  ? "bg-destructive"
                  : "bg-primary"
              }`}
              style={{ width: `${quotaUsedPercent}%` }}
            />
          </div>
        </div>

        {canUpload && (
          <Button
            onClick={() => setUploadOpen(true)}
            className="w-full sm:w-auto"
          >
            <Plus className="mr-2 h-4 w-4" />
            Upload Document
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, filename or vendor..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Categories</option>
            <option value="CONTRACT">Contract</option>
            <option value="INVOICE">Invoice</option>
            <option value="AGREEMENT">Agreement</option>
            {userRole !== "FINANCE" && (
              <>
                <option value="PLAN">Plan</option>
                <option value="PERMIT">Permit</option>
                <option value="IMAGE">Image</option>
                <option value="OTHER">Other</option>
              </>
            )}
          </select>

          {/* Vendor Filter */}
          {canViewVendors && vendors.length > 0 && (
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring max-w-[180px] truncate"
            >
              <option value="ALL">All Vendors</option>
              <option value="UNLINKED">General (No vendor)</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}

          {(search || categoryFilter !== "ALL" || vendorFilter !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setCategoryFilter("ALL");
                setVendorFilter("ALL");
              }}
              className="text-xs h-9"
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Documents Table or Empty State */}
      {filteredDocuments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <Files className="mx-auto h-12 w-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-base font-semibold text-foreground">
            {documents.length === 0 ? "No documents yet" : "No documents match filters"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {documents.length === 0
              ? "Upload contracts, supplier invoices, floor plans, and permits to keep your event organized in one place."
              : "Try clearing search keywords or resetting category and vendor filters."}
          </p>
          {canUpload && documents.length === 0 && (
            <Button onClick={() => setUploadOpen(true)} className="mt-6">
              <Plus className="mr-2 h-4 w-4" />
              Upload First Document
            </Button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
                <tr>
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Linked Vendor</th>
                  <th className="py-3 px-4">File Info</th>
                  <th className="py-3 px-4">Uploaded By</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDocuments.map((doc) => {
                  const meta = CATEGORY_META[doc.category] || CATEGORY_META.OTHER;
                  const Icon = meta.icon;
                  const ext = getFileExtension(doc.originalFilename);

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      {/* Title & Filename */}
                      <td className="py-3.5 px-4 font-medium text-foreground">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-muted border border-border/60 text-primary shrink-0">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate max-w-[240px] sm:max-w-xs">
                              {doc.title}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono truncate max-w-[240px]">
                              {doc.originalFilename}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category Badge */}
                      <td className="py-3.5 px-4">
                        <Badge
                          variant="outline"
                          className={`text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </Badge>
                      </td>

                      {/* Linked Vendor */}
                      <td className="py-3.5 px-4 text-xs">
                        {doc.vendor ? (
                          <div className="flex items-center gap-1.5 font-medium text-foreground">
                            <Store className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="truncate max-w-[140px]">
                              {doc.vendor.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>

                      {/* File Info */}
                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        <div className="font-mono font-medium text-foreground">
                          {ext}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatFileSize(doc.sizeBytes)}
                        </div>
                      </td>

                      {/* Uploaded By & Date */}
                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1 font-medium text-foreground">
                          <User className="h-3 w-3 text-muted-foreground" />
                          <span>
                            {doc.uploadedBy?.name || doc.uploadedBy?.email || "Team member"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span>
                            {new Date(doc.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Download Button */}
                          <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="Download file"
                          >
                            <a
                              href={`/api/events/${eventId}/documents/${doc.id}/download`}
                              download={doc.originalFilename}
                            >
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>

                          {/* Edit Button (OWNER / MANAGER only) */}
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => setEditingDoc(doc)}
                              title="Edit details"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}

                          {/* Delete Button (OWNER / MANAGER only) */}
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() =>
                                setDeletingDoc({ id: doc.id, title: doc.title })
                              }
                              title="Delete document"
                            >
                              <Trash2 className="h-4 w-4" />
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
      )}

      {/* Upload Dialog */}
      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        eventId={eventId}
        vendors={vendors}
        canManageVendors={canViewVendors}
        userRole={userRole}
        defaultVendorId={urlVendorId}
      />

      {/* Edit Dialog */}
      <EditDocumentDialog
        open={Boolean(editingDoc)}
        onOpenChange={(open) => !open && setEditingDoc(null)}
        document={editingDoc}
        vendors={vendors}
        canManageVendors={canViewVendors}
      />

      {/* Delete Dialog */}
      <DeleteDocumentDialog
        open={Boolean(deletingDoc)}
        onOpenChange={(open) => !open && setDeletingDoc(null)}
        document={deletingDoc}
      />
    </div>
  );
}

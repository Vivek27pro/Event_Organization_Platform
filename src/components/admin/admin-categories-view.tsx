"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdminConfirmDialog } from "@/components/admin/admin-confirm-dialog";
import {
  createSystemCategoryAction,
  renameCategoryAction,
  hideCategoryAction,
  unhideCategoryAction,
} from "@/features/admin/actions";
import {
  Tag,
  Plus,
  EyeOff,
  Eye,
  Edit2,
  AlertCircle,
  Loader2,
} from "lucide-react";

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
  isHidden: boolean;
  eventsCount: number;
  creatorName: string | null;
  createdAt: Date | string;
}

interface AdminCategoriesViewProps {
  categories: AdminCategoryRow[];
}

export function AdminCategoriesView({ categories }: AdminCategoriesViewProps) {
  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [renameCategory, setRenameCategory] = useState<AdminCategoryRow | null>(null);
  const [renameName, setRenameName] = useState("");
  const [renameLoading, setRenameLoading] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [hideTarget, setHideTarget] = useState<AdminCategoryRow | null>(null);
  const [unhideTarget, setUnhideTarget] = useState<AdminCategoryRow | null>(null);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = createName.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setCreateError("Category name must be between 2 and 40 characters.");
      return;
    }

    setCreateLoading(true);
    setCreateError(null);

    const res = await createSystemCategoryAction(trimmed);
    setCreateLoading(false);

    if (!res.success) {
      setCreateError(res.error || "Failed to create category");
    } else {
      setCreateName("");
      setIsCreateOpen(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameCategory) return;
    const trimmed = renameName.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setRenameError("Category name must be between 2 and 40 characters.");
      return;
    }

    setRenameLoading(true);
    setRenameError(null);

    const res = await renameCategoryAction(renameCategory.id, trimmed);
    setRenameLoading(false);

    if (!res.success) {
      setRenameError(res.error || "Failed to rename category");
    } else {
      setRenameCategory(null);
      setRenameName("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{categories.length}</span> categories
        </p>
        <Button
          size="sm"
          onClick={() => setIsCreateOpen(true)}
          className="min-h-[44px] sm:min-h-[36px]"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Create System Category
        </Button>
      </div>

      {/* Mobile Category Cards */}
      <div className="grid grid-cols-1 gap-3 sm:hidden">
        {categories.map((cat) => (
          <div key={cat.id} className="p-4 rounded-xl border border-border bg-card space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">{cat.name}</span>
                  {cat.isSystem ? (
                    <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
                      System
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      Custom
                    </Badge>
                  )}
                </div>
                <p className="text-xs font-mono text-muted-foreground mt-0.5">{cat.slug}</p>
              </div>

              {cat.isHidden ? (
                <Badge variant="destructive" className="text-[10px]">
                  Hidden
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                  Visible
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground pt-1 border-t border-border/60">
              <div>
                <span className="text-[10px] uppercase block">Usage</span>
                <span className="font-medium text-foreground">{cat.eventsCount} events</span>
              </div>
              <div>
                <span className="text-[10px] uppercase block">Creator</span>
                <span className="text-foreground">{cat.creatorName || (cat.isSystem ? "Platform" : "User")}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-border/60 flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-9 px-2.5 text-xs"
                onClick={() => {
                  setRenameCategory(cat);
                  setRenameName(cat.name);
                  setRenameError(null);
                }}
              >
                <Edit2 className="h-3.5 w-3.5 mr-1" />
                Rename
              </Button>

              {cat.isHidden ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  onClick={() => setUnhideTarget(cat)}
                >
                  <Eye className="h-3.5 w-3.5 mr-1" />
                  Unhide
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 text-xs text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                  onClick={() => setHideTarget(cat)}
                >
                  <EyeOff className="h-3.5 w-3.5 mr-1" />
                  Hide
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Categories Table */}
      <div className="hidden sm:block overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm" role="table">
          <thead className="bg-muted/50 text-xs uppercase font-semibold text-muted-foreground border-b border-border">
            <tr>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Events Using</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Creator</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-medium text-foreground">{cat.name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{cat.slug}</p>
                </td>
                <td className="px-4 py-3">
                  {cat.isSystem ? (
                    <Badge variant="outline" className="text-xs border-primary/40 text-primary">
                      System
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      Custom
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-foreground font-medium text-xs">
                  {cat.eventsCount} events
                </td>
                <td className="px-4 py-3">
                  {cat.isHidden ? (
                    <Badge variant="destructive" className="text-xs">
                      Hidden from wizard
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                      Visible
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {cat.creatorName || (cat.isSystem ? "Platform" : "User")}
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs min-h-[36px]"
                    onClick={() => {
                      setRenameCategory(cat);
                      setRenameName(cat.name);
                      setRenameError(null);
                    }}
                  >
                    <Edit2 className="h-3.5 w-3.5 mr-1" />
                    Rename
                  </Button>

                  {cat.isHidden ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 min-h-[36px]"
                      onClick={() => setUnhideTarget(cat)}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      Unhide
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 min-h-[36px]"
                      onClick={() => setHideTarget(cat)}
                    >
                      <EyeOff className="h-3.5 w-3.5 mr-1" />
                      Hide
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create System Category Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-primary" />
                <span>Create System Category</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                System categories are globally available in the event wizard for all organizers.
              </DialogDescription>
            </DialogHeader>

            {createError && (
              <div className="mt-3 rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-2 py-4">
              <div className="flex justify-between items-center">
                <Label htmlFor="create-cat-name" className="text-xs font-semibold">
                  Category Name <span className="text-destructive">*</span>
                </Label>
                <span className="text-[11px] text-muted-foreground">{createName.trim().length} / 40</span>
              </div>
              <Input
                id="create-cat-name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Festival, Hackathon, Fundraiser..."
                maxLength={40}
                className="text-sm"
                disabled={createLoading}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Must be between 2 and 40 characters. Unique name and slug required.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={createLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createLoading || createName.trim().length < 2}>
                {createLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Category"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Category Modal */}
      {renameCategory && (
        <Dialog open={true} onOpenChange={(open) => !open && setRenameCategory(null)}>
          <DialogContent className="sm:max-w-md">
            <form onSubmit={handleRenameSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Edit2 className="h-5 w-5 text-primary" />
                  <span>Rename Category</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground pt-1">
                  Existing events linked to this category will reflect the updated title immediately.
                </DialogDescription>
              </DialogHeader>

              {renameError && (
                <div className="mt-3 rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{renameError}</span>
                </div>
              )}

              <div className="space-y-2 py-4">
                <div className="flex justify-between items-center">
                  <Label htmlFor="rename-cat-name" className="text-xs font-semibold">
                    Updated Name <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-[11px] text-muted-foreground">{renameName.trim().length} / 40</span>
                </div>
                <Input
                  id="rename-cat-name"
                  value={renameName}
                  onChange={(e) => setRenameName(e.target.value)}
                  maxLength={40}
                  className="text-sm"
                  disabled={renameLoading}
                  required
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRenameCategory(null)}
                  disabled={renameLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={renameLoading || renameName.trim().length < 2}>
                  {renameLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Hide Category Dialog (Requires Reason) */}
      {hideTarget && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && setHideTarget(null)}
          title={`Hide Category: ${hideTarget.name}`}
          description="Hidden categories will no longer be offered to organizers in the event creation wizard. Existing events using this category retain it."
          actionLabel="Hide Category"
          variant="destructive"
          reasonPlaceholder="Specify reason for hiding (e.g. Deprecated event type, redundant taxonomy)..."
          onConfirm={async (reason) => {
            return await hideCategoryAction(hideTarget.id, reason);
          }}
        />
      )}

      {/* Unhide Category Dialog (Requires Reason) */}
      {unhideTarget && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && setUnhideTarget(null)}
          title={`Unhide Category: ${unhideTarget.name}`}
          description="This category will once again appear in the event creation wizard for all users."
          actionLabel="Unhide Category"
          variant="default"
          reasonPlaceholder="Specify reason for unhiding (e.g. Seasonal relevance restored, requested by community)..."
          onConfirm={async (reason) => {
            return await unhideCategoryAction(unhideTarget.id, reason);
          }}
        />
      )}
    </div>
  );
}

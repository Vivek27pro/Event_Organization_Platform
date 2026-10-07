"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Globe,
  Save,
  Check,
  AlertCircle,
  Eye,
  Settings2,
  Lock,
  MessageSquare,
  Copy,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  type FormStatus,
  type FormFieldType,
  MAX_FORM_FIELDS,
  MAX_FORM_TITLE_LENGTH,
} from "@/features/forms/schemas";
import {
  updateFormDetailsAction,
  updateFormFieldsAction,
  publishFormAction,
  closeFormAction,
} from "@/features/forms/actions";
import { FieldDialog, type EditableField } from "./field-dialog";

export interface FormBuilderProps {
  eventId: string;
  eventName: string;
  initialForm: {
    id: string;
    eventId: string;
    title: string;
    description?: string | null;
    status: FormStatus;
    publicId: string;
    confirmationMessage?: string | null;
    closesAt?: Date | string | null;
    maxResponses?: number | null;
    fields: Array<{
      id: string;
      label: string;
      type: FormFieldType;
      required: boolean;
      helpText?: string | null;
      placeholder?: string | null;
      options?: string[] | null | unknown;
      sortOrder: number;
    }>;
    _count: {
      responses: number;
    };
  };
  canManage: boolean;
}

export function FormBuilderView({
  eventId,
  eventName,
  initialForm,
  canManage,
}: FormBuilderProps) {
  const router = useRouter();

  // Form details state
  const [title, setTitle] = useState(initialForm.title);
  const [description, setDescription] = useState(initialForm.description || "");
  const [confirmationMessage, setConfirmationMessage] = useState(
    initialForm.confirmationMessage || ""
  );
  const [closesAt, setClosesAt] = useState(
    initialForm.closesAt
      ? new Date(initialForm.closesAt).toISOString().split("T")[0]
      : ""
  );
  const [maxResponses, setMaxResponses] = useState(
    initialForm.maxResponses ? String(initialForm.maxResponses) : ""
  );

  // Status state
  const [status, setStatus] = useState<FormStatus>(initialForm.status);

  // Fields state
  const [fields, setFields] = useState<EditableField[]>(
    initialForm.fields.map((f, i) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      required: f.required,
      helpText: f.helpText,
      placeholder: f.placeholder,
      options: Array.isArray(f.options) ? f.options : null,
      sortOrder: i,
    }))
  );

  // UI state
  const [activeTab, setActiveTab] = useState<"fields" | "settings" | "preview">("fields");
  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [editingFieldIndex, setEditingFieldIndex] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  function handleAddField() {
    if (fields.length >= MAX_FORM_FIELDS) {
      setError(`Cannot exceed ${MAX_FORM_FIELDS} fields per form`);
      return;
    }
    setEditingFieldIndex(null);
    setFieldDialogOpen(true);
  }

  function handleEditField(index: number) {
    setEditingFieldIndex(index);
    setFieldDialogOpen(true);
  }

  function handleDeleteField(index: number) {
    const updated = fields.filter((_, i) => i !== index).map((f, idx) => ({ ...f, sortOrder: idx }));
    setFields(updated);
  }

  function handleMoveUp(index: number) {
    if (index === 0) return;
    const next = [...fields];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setFields(next.map((f, idx) => ({ ...f, sortOrder: idx })));
  }

  function handleMoveDown(index: number) {
    if (index === fields.length - 1) return;
    const next = [...fields];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setFields(next.map((f, idx) => ({ ...f, sortOrder: idx })));
  }

  function handleSaveFieldDialog(fieldData: EditableField) {
    if (editingFieldIndex !== null) {
      const next = [...fields];
      next[editingFieldIndex] = { ...fieldData, sortOrder: editingFieldIndex };
      setFields(next);
    } else {
      setFields([...fields, { ...fieldData, sortOrder: fields.length }]);
    }
    setFieldDialogOpen(false);
  }

  async function handleSaveAll() {
    setError(null);
    setSaving(true);
    setSaveSuccess(false);

    try {
      // 1. Save details
      const detailsRes = await updateFormDetailsAction({
        formId: initialForm.id,
        title: title.trim(),
        description: description.trim() || null,
        confirmationMessage: confirmationMessage.trim() || null,
        closesAt: closesAt ? new Date(closesAt).toISOString() : null,
        maxResponses: maxResponses ? parseInt(maxResponses, 10) : null,
      });

      if (!detailsRes.success) {
        setError(detailsRes.error || "Failed to update form settings");
        setSaving(false);
        return;
      }

      // 2. Save fields
      const fieldsRes = await updateFormFieldsAction({
        formId: initialForm.id,
        fields,
      });

      if (!fieldsRes.success) {
        setError(fieldsRes.error || "Failed to save form fields");
        setSaving(false);
        return;
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish() {
    setError(null);
    setPublishing(true);

    try {
      if (status === "DRAFT" || status === "CLOSED") {
        if (fields.length < 1) {
          setError("A form needs at least 1 field to be published");
          setPublishing(false);
          return;
        }

        const res = await publishFormAction(initialForm.id);
        if (!res.success) {
          setError(res.error || "Failed to publish form");
        } else {
          setStatus("PUBLISHED");
          router.refresh();
        }
      } else if (status === "PUBLISHED") {
        const res = await closeFormAction(initialForm.id);
        if (!res.success) {
          setError(res.error || "Failed to close form");
        } else {
          setStatus("CLOSED");
          router.refresh();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setPublishing(false);
    }
  }

  function handleCopyPublicLink() {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/f/${initialForm.publicId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Status Navigation */}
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
              {title || "Untitled Form"}
            </h2>
            {status === "PUBLISHED" ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
                Published
              </Badge>
            ) : status === "CLOSED" ? (
              <Badge variant="secondary">Closed</Badge>
            ) : (
              <Badge variant="outline" className="border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10">
                Draft
              </Badge>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Link to Responses */}
          <Link href={`/dashboard/events/${eventId}/forms/${initialForm.id}/responses`}>
            <Button variant="outline" size="sm" className="h-9">
              <MessageSquare className="h-4 w-4 mr-1.5" />
              <span>Responses ({initialForm._count.responses})</span>
            </Button>
          </Link>

          {/* Copy Link */}
          {status === "PUBLISHED" && (
            <Button
              variant="outline"
              size="sm"
              className="h-9"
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
                  <span>Copy Public Link</span>
                </>
              )}
            </Button>
          )}

          {canManage && (
            <>
              {/* Publish / Close */}
              <Button
                variant={status === "PUBLISHED" ? "secondary" : "default"}
                size="sm"
                className="h-9"
                onClick={handleTogglePublish}
                disabled={publishing}
              >
                {publishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {status === "PUBLISHED" ? (
                  <>
                    <Lock className="mr-1.5 h-4 w-4" />
                    Close Form
                  </>
                ) : status === "CLOSED" ? (
                  <>
                    <Globe className="mr-1.5 h-4 w-4" />
                    Reopen Form
                  </>
                ) : (
                  <>
                    <Globe className="mr-1.5 h-4 w-4" />
                    Publish Form
                  </>
                )}
              </Button>

              {/* Save Button */}
              <Button
                variant="default"
                size="sm"
                className="h-9"
                onClick={handleSaveAll}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : saveSuccess ? (
                  <CheckCircle2 className="mr-1.5 h-4 w-4 text-emerald-400" />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" />
                )}
                {saveSuccess ? "Saved!" : "Save Changes"}
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs Switcher: Form Fields | Form Settings | Live Preview */}
      <div className="flex border-b border-border space-x-4">
        <button
          type="button"
          onClick={() => setActiveTab("fields")}
          className={`pb-2.5 text-sm font-semibold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === "fields"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Fields ({fields.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`pb-2.5 text-sm font-semibold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === "settings"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Settings2 className="h-4 w-4" />
          <span>Form Settings</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("preview")}
          className={`pb-2.5 text-sm font-semibold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === "preview"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Eye className="h-4 w-4" />
          <span>Live Preview</span>
        </button>
      </div>

      {/* TAB 1: FORM FIELDS */}
      {activeTab === "fields" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-foreground">Questions & Fields</h3>
              <p className="text-xs text-muted-foreground">
                Add, reorder, and configure inputs. Max {MAX_FORM_FIELDS} fields per form.
              </p>
            </div>

            {canManage && (
              <Button
                onClick={handleAddField}
                size="sm"
                disabled={fields.length >= MAX_FORM_FIELDS}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Field
              </Button>
            )}
          </div>

          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center bg-card/40">
              <FileText className="mx-auto h-10 w-10 text-muted-foreground/60" />
              <h4 className="mt-2 text-sm font-semibold text-foreground">No fields in this form</h4>
              <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
                Add questions such as attendee name, contact details, or choices before publishing.
              </p>
              {canManage && (
                <Button onClick={handleAddField} size="sm" className="mt-4">
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add First Field
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {fields.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card hover:border-primary/30 transition-all gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-foreground truncate">
                          {f.label}
                        </span>
                        {f.required && (
                          <span className="text-[10px] font-semibold text-destructive uppercase tracking-wider">
                            *Required
                          </span>
                        )}
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {f.type}
                        </Badge>
                      </div>
                      {f.helpText && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {f.helpText}
                        </p>
                      )}
                      {Array.isArray(f.options) && f.options.length > 0 && (
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          Options: {f.options.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      {/* Move Up */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        disabled={idx === 0}
                        onClick={() => handleMoveUp(idx)}
                        title="Move Up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>

                      {/* Move Down */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        disabled={idx === fields.length - 1}
                        onClick={() => handleMoveDown(idx)}
                        title="Move Down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>

                      {/* Edit */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => handleEditField(idx)}
                        title="Edit Field"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>

                      {/* Delete */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteField(idx)}
                        title="Delete Field"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FORM SETTINGS */}
      {activeTab === "settings" && (
        <div className="max-w-2xl space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <Label htmlFor="builder-title">Form Title *</Label>
            <Input
              id="builder-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VIP RSVP & Registration"
              maxLength={MAX_FORM_TITLE_LENGTH}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="builder-desc">Header Description / Instructions</Label>
            <Textarea
              id="builder-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shown to attendees directly under the form title..."
              rows={3}
              maxLength={2000}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="builder-confirm">Confirmation Message</Label>
            <Textarea
              id="builder-confirm"
              value={confirmationMessage}
              onChange={(e) => setConfirmationMessage(e.target.value)}
              placeholder="Thank you message displayed after a successful submission..."
              rows={2}
              maxLength={1000}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="builder-closes">Closing Date (Optional)</Label>
              <Input
                id="builder-closes"
                type="date"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Automatically stops accepting responses after this date.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="builder-max">Max Responses (Optional)</Label>
              <Input
                id="builder-max"
                type="number"
                min="1"
                max="5000"
                value={maxResponses}
                onChange={(e) => setMaxResponses(e.target.value)}
                placeholder="Unlimited (up to 5000 cap)"
              />
              <p className="text-[11px] text-muted-foreground">
                Cap total entries. Current entries: {initialForm._count.responses}.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE PREVIEW */}
      {activeTab === "preview" && (
        <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
          <div className="text-center pb-6 border-b border-border space-y-1">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              {eventName}
            </span>
            <h1 className="text-2xl font-bold text-foreground">
              {title || "Untitled Form"}
            </h1>
            {description && (
              <p className="text-sm text-muted-foreground whitespace-pre-line mt-2">
                {description}
              </p>
            )}
          </div>

          {fields.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No fields added to this form yet.
            </div>
          ) : (
            <div className="space-y-5 pt-6">
              {fields.map((f, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold text-foreground">
                      {f.label} {f.required && <span className="text-destructive">*</span>}
                    </Label>
                    <span className="text-[11px] text-muted-foreground uppercase font-mono">
                      {f.type}
                    </span>
                  </div>

                  {f.helpText && (
                    <p className="text-xs text-muted-foreground">{f.helpText}</p>
                  )}

                  {/* Render preview widget based on type */}
                  {f.type === "TEXT" && (
                    <Input placeholder={f.placeholder || "Short answer"} disabled />
                  )}
                  {f.type === "LONG_TEXT" && (
                    <Textarea placeholder={f.placeholder || "Long answer"} rows={3} disabled />
                  )}
                  {f.type === "NUMBER" && (
                    <Input type="number" placeholder={f.placeholder || "0"} disabled />
                  )}
                  {f.type === "EMAIL" && (
                    <Input type="email" placeholder={f.placeholder || "email@example.com"} disabled />
                  )}
                  {f.type === "PHONE" && (
                    <Input type="tel" placeholder={f.placeholder || "+91 98765 43210"} disabled />
                  )}
                  {f.type === "DATE" && (
                    <Input type="date" disabled />
                  )}
                  {f.type === "DROPDOWN" && (
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-muted/40 px-3 py-1 text-sm text-muted-foreground"
                      disabled
                    >
                      <option>Select an option...</option>
                      {f.options?.map((opt, oi) => (
                        <option key={oi}>{opt}</option>
                      ))}
                    </select>
                  )}
                  {f.type === "RADIO" && (
                    <div className="space-y-1.5 pt-1">
                      {f.options?.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input type="radio" name={`prev-${i}`} disabled />
                          <span className="text-xs text-foreground">{opt}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {f.type === "CHECKBOX" && (
                    <div className="space-y-1.5 pt-1">
                      {f.options?.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input type="checkbox" disabled />
                          <span className="text-xs text-foreground">{opt}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <Button className="w-full mt-6" disabled>
                Submit Response (Preview Mode)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Field Editor Dialog */}
      <FieldDialog
        open={fieldDialogOpen}
        onOpenChange={setFieldDialogOpen}
        field={editingFieldIndex !== null ? fields[editingFieldIndex] : null}
        onSave={handleSaveFieldDialog}
      />
    </div>
  );
}

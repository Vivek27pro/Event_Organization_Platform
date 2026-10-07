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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type FormFieldType,
  MAX_FIELD_LABEL_LENGTH,
  OPTION_MAX_LENGTH,
  MIN_OPTIONS_COUNT,
  MAX_OPTIONS_COUNT,
  validateFieldOptions,
} from "@/features/forms/schemas";
import { Plus, Trash2, AlertCircle } from "lucide-react";

export interface EditableField {
  id?: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  helpText?: string | null;
  placeholder?: string | null;
  options?: string[] | null;
  sortOrder: number;
}

interface FieldDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  field?: EditableField | null;
  onSave: (field: EditableField) => void;
}

export function FieldDialog({
  open,
  onOpenChange,
  field,
  onSave,
}: FieldDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        {open && (
          <FieldDialogInner
            field={field}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FieldDialogInner({
  field,
  onClose,
  onSave,
}: {
  field?: EditableField | null;
  onClose: () => void;
  onSave: (field: EditableField) => void;
}) {
  const isEditing = Boolean(field);

  const [label, setLabel] = useState(field?.label || "");
  const [type, setType] = useState<FormFieldType>(field?.type || "TEXT");
  const [required, setRequired] = useState(field?.required ?? false);
  const [helpText, setHelpText] = useState(field?.helpText || "");
  const [placeholder, setPlaceholder] = useState(field?.placeholder || "");

  const [options, setOptions] = useState<string[]>(
    Array.isArray(field?.options) && field.options.length > 0
      ? [...field.options]
      : ["Option 1", "Option 2"]
  );
  const [newOptionInput, setNewOptionInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isChoiceType = type === "DROPDOWN" || type === "RADIO" || type === "CHECKBOX";

  function handleAddOption() {
    const val = newOptionInput.trim();
    if (!val) return;
    if (val.length > OPTION_MAX_LENGTH) {
      setError(`Option cannot exceed ${OPTION_MAX_LENGTH} characters`);
      return;
    }
    if (options.some((o) => o.toLowerCase() === val.toLowerCase())) {
      setError("This option already exists");
      return;
    }
    if (options.length >= MAX_OPTIONS_COUNT) {
      setError(`Maximum ${MAX_OPTIONS_COUNT} options allowed`);
      return;
    }
    setOptions([...options, val]);
    setNewOptionInput("");
    setError(null);
  }

  function handleRemoveOption(index: number) {
    if (options.length <= MIN_OPTIONS_COUNT) {
      setError(`Choice fields require at least ${MIN_OPTIONS_COUNT} options`);
      return;
    }
    setOptions(options.filter((_, i) => i !== index));
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setError("Field label is required");
      return;
    }
    if (trimmedLabel.length > MAX_FIELD_LABEL_LENGTH) {
      setError(`Label cannot exceed ${MAX_FIELD_LABEL_LENGTH} characters`);
      return;
    }

    if (type === "FILE_UPLOAD") {
      setError("File upload fields are coming soon in Phase 5B");
      return;
    }

    if (isChoiceType) {
      const optCheck = validateFieldOptions(options);
      if (!optCheck.valid) {
        setError(optCheck.error || "Invalid choices configured");
        return;
      }
    }

    onSave({
      id: field?.id || (isEditing ? field?.id : undefined),
      label: trimmedLabel,
      type,
      required,
      helpText: helpText.trim() || null,
      placeholder: placeholder.trim() || null,
      options: isChoiceType ? options : null,
      sortOrder: field?.sortOrder ?? 0,
    });

    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit Field" : "Add Form Field"}</DialogTitle>
        <DialogDescription>
          Configure field label, question type, and validation constraints.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        {/* Label */}
        <div className="space-y-1.5">
          <Label htmlFor="field-label">Field Label / Question *</Label>
          <Input
            id="field-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Full Name, Dietary Preferences"
            required
            maxLength={MAX_FIELD_LABEL_LENGTH}
          />
          <p className="text-[11px] text-muted-foreground text-right">
            {label.length}/{MAX_FIELD_LABEL_LENGTH}
          </p>
        </div>

        {/* Type */}
        <div className="space-y-1.5">
          <Label htmlFor="field-type">Field Type *</Label>
          <select
            id="field-type"
            value={type}
            onChange={(e) => setType(e.target.value as FormFieldType)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="TEXT">Short Text (up to 200 chars)</option>
            <option value="LONG_TEXT">Long Paragraph (up to 2000 chars)</option>
            <option value="NUMBER">Number (integer or decimal)</option>
            <option value="EMAIL">Email Address</option>
            <option value="PHONE">Phone Number</option>
            <option value="DROPDOWN">Dropdown (choose 1)</option>
            <option value="RADIO">Radio Buttons (choose 1)</option>
            <option value="CHECKBOX">Checkboxes (choose multiple)</option>
            <option value="DATE">Date</option>
            <option value="FILE_UPLOAD" disabled>
              File upload (coming soon)
            </option>
          </select>
        </div>

        {/* Required Checkbox */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="field-required"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
            className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
          />
          <Label htmlFor="field-required" className="cursor-pointer text-sm font-medium">
            Required field (attendee must answer)
          </Label>
        </div>

        {/* Options Editor (for DROPDOWN, RADIO, CHECKBOX) */}
        {isChoiceType && (
          <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Choices ({options.length}/{MAX_OPTIONS_COUNT}) *
              </Label>
              <span className="text-[11px] text-muted-foreground">
                2 to 20 options
              </span>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <div className="flex-1 px-2.5 py-1 text-xs rounded bg-background border border-border text-foreground truncate">
                    {opt}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemoveOption(idx)}
                    disabled={options.length <= MIN_OPTIONS_COUNT}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            {options.length < MAX_OPTIONS_COUNT && (
              <div className="flex items-center gap-2 pt-1">
                <Input
                  value={newOptionInput}
                  onChange={(e) => setNewOptionInput(e.target.value)}
                  placeholder="New option name..."
                  className="h-8 text-xs"
                  maxLength={OPTION_MAX_LENGTH}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddOption();
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-8 text-xs shrink-0"
                  onClick={handleAddOption}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Placeholder */}
        {!isChoiceType && (
          <div className="space-y-1.5">
            <Label htmlFor="field-placeholder">Placeholder Hint</Label>
            <Input
              id="field-placeholder"
              value={placeholder}
              onChange={(e) => setPlaceholder(e.target.value)}
              placeholder="e.g. Type your response here..."
              maxLength={200}
            />
          </div>
        )}

        {/* Help Text */}
        <div className="space-y-1.5">
          <Label htmlFor="field-help">Help Text / Instruction</Label>
          <Input
            id="field-help"
            value={helpText}
            onChange={(e) => setHelpText(e.target.value)}
            placeholder="e.g. Include your country code for international phone numbers"
            maxLength={300}
          />
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          {isEditing ? "Update Field" : "Add Field"}
        </Button>
      </DialogFooter>
    </form>
  );
}

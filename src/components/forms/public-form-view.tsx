"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, AlertCircle, CheckCircle2, Loader2, Clock } from "lucide-react";
import { type FormFieldType } from "@/features/forms/schemas";
import { submitPublicFormAction } from "@/features/forms/actions";

export interface PublicFormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  helpText?: string | null;
  placeholder?: string | null;
  options?: string[] | null;
}

export interface PublicFormViewProps {
  publicId: string;
  eventName: string;
  eventDate?: Date | string | null;
  title: string;
  description?: string | null;
  fields: PublicFormField[];
  closesAt?: Date | string | null;
}

export function PublicFormView({
  publicId,
  eventName,
  eventDate,
  title,
  description,
  fields,
  closesAt,
}: PublicFormViewProps) {
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  function handleInputChange(fieldId: string, value: unknown) {
    setAnswers((prev) => ({
      ...prev,
      [fieldId]: value,
    }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[fieldId];
        return copy;
      });
    }
  }

  function handleCheckboxToggle(fieldId: string, optionValue: string) {
    const currentList: string[] = Array.isArray(answers[fieldId]) ? [...answers[fieldId]] : [];
    const index = currentList.indexOf(optionValue);
    if (index >= 0) {
      currentList.splice(index, 1);
    } else {
      currentList.push(optionValue);
    }
    handleInputChange(fieldId, currentList);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGeneralError(null);
    setErrors({});
    setSubmitting(true);

    try {
      const res = await submitPublicFormAction({
        publicId,
        answers,
        honeypot,
      });

      if (!res.success) {
        if (res.validationErrors) {
          setErrors(res.validationErrors);
        }
        setGeneralError(res.error || "Failed to submit response. Please check your answers.");
        setSubmitting(false);
        return;
      }

      setConfirmationMessage(res.confirmationMessage || "Thank you! Your response has been recorded.");
      setSubmitted(true);
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-muted/20 flex flex-col items-center justify-center p-4 sm:p-6">
        <Card className="max-w-lg w-full text-center border-border shadow-md">
          <CardHeader className="pb-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-emerald-500/15 flex items-center justify-center text-emerald-600 mb-2">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <CardTitle className="text-2xl font-bold text-foreground">
              Response Submitted
            </CardTitle>
            <CardDescription className="text-sm font-medium text-foreground/80 mt-1">
              {eventName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl bg-card border border-border text-sm text-foreground whitespace-pre-line text-left leading-relaxed">
              {confirmationMessage}
            </div>
            <p className="text-xs text-muted-foreground pt-2">
              You may now safely close this window.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/15 flex flex-col items-center py-8 px-4 sm:px-6">
      <div className="max-w-xl w-full space-y-6">
        {/* Form Header Card */}
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-3">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              {eventName}
            </span>
            {eventDate && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {new Date(eventDate).toLocaleDateString(undefined, {
                    dateStyle: "full",
                  })}
                </span>
              </div>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {title}
          </h1>

          {description && (
            <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed pt-1">
              {description}
            </p>
          )}

          {closesAt && (
            <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-lg border border-amber-500/20 mt-2">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Submission deadline: {new Date(closesAt).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        {generalError && (
          <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-xl border border-destructive/20">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        {/* Dynamic Form Questions */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Honeypot anti-spam field (hidden from legitimate humans, filled by bots) */}
          <div className="hidden" aria-hidden="true" style={{ display: "none" }}>
            <label htmlFor="hp_check">Leave this field blank</label>
            <input
              type="text"
              id="hp_check"
              name="hp_check"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
            {fields.map((f) => {
              const fieldError = errors[f.id];
              const value = answers[f.id];
              const strValue =
                typeof value === "string" || typeof value === "number"
                  ? String(value)
                  : "";

              return (
                <div key={f.id} className="space-y-2">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor={`field-${f.id}`}
                      className="text-sm font-semibold text-foreground flex items-center justify-between"
                    >
                      <span>
                        {f.label} {f.required && <span className="text-destructive">*</span>}
                      </span>
                    </Label>
                    {f.helpText && (
                      <p className="text-xs text-muted-foreground">{f.helpText}</p>
                    )}
                  </div>

                  {/* TEXT input */}
                  {f.type === "TEXT" && (
                    <Input
                      id={`field-${f.id}`}
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      placeholder={f.placeholder || ""}
                      maxLength={200}
                      required={f.required}
                    />
                  )}

                  {/* LONG_TEXT textarea */}
                  {f.type === "LONG_TEXT" && (
                    <Textarea
                      id={`field-${f.id}`}
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      placeholder={f.placeholder || ""}
                      rows={4}
                      maxLength={2000}
                      required={f.required}
                    />
                  )}

                  {/* NUMBER input */}
                  {f.type === "NUMBER" && (
                    <Input
                      id={`field-${f.id}`}
                      type="number"
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      placeholder={f.placeholder || ""}
                      required={f.required}
                    />
                  )}

                  {/* EMAIL input */}
                  {f.type === "EMAIL" && (
                    <Input
                      id={`field-${f.id}`}
                      type="email"
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      placeholder={f.placeholder || "email@example.com"}
                      required={f.required}
                    />
                  )}

                  {/* PHONE input */}
                  {f.type === "PHONE" && (
                    <Input
                      id={`field-${f.id}`}
                      type="tel"
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      placeholder={f.placeholder || "+91 98765 43210"}
                      required={f.required}
                    />
                  )}

                  {/* DATE input */}
                  {f.type === "DATE" && (
                    <Input
                      id={`field-${f.id}`}
                      type="date"
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      required={f.required}
                    />
                  )}

                  {/* DROPDOWN select */}
                  {f.type === "DROPDOWN" && (
                    <select
                      id={`field-${f.id}`}
                      value={strValue}
                      onChange={(e) => handleInputChange(f.id, e.target.value)}
                      required={f.required}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <option value="">— Select an option —</option>
                      {f.options?.map((opt, oi) => (
                        <option key={oi} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* RADIO list */}
                  {f.type === "RADIO" && (
                    <div className="space-y-2 pt-1">
                      {f.options?.map((opt, oi) => (
                        <label
                          key={oi}
                          className="flex items-center gap-2.5 p-2 rounded-lg border border-border hover:bg-muted/30 cursor-pointer transition-colors text-sm"
                        >
                          <input
                            type="radio"
                            name={`radio-${f.id}`}
                            value={opt}
                            checked={value === opt}
                            onChange={() => handleInputChange(f.id, opt)}
                            required={f.required}
                            className="text-primary focus:ring-primary"
                          />
                          <span className="text-foreground">{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {/* CHECKBOX list */}
                  {f.type === "CHECKBOX" && (
                    <div className="space-y-2 pt-1">
                      {f.options?.map((opt, oi) => {
                        const checked = Array.isArray(value) && value.includes(opt);
                        return (
                          <label
                            key={oi}
                            className="flex items-center gap-2.5 p-2 rounded-lg border border-border hover:bg-muted/30 cursor-pointer transition-colors text-sm"
                          >
                            <input
                              type="checkbox"
                              value={opt}
                              checked={checked}
                              onChange={() => handleCheckboxToggle(f.id, opt)}
                              className="rounded border-input text-primary focus:ring-primary"
                            />
                            <span className="text-foreground">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {fieldError && (
                    <p className="text-xs font-medium text-destructive mt-1">
                      {fieldError}
                    </p>
                  )}
                </div>
              );
            })}

            <Button
              type="submit"
              className="w-full h-11 text-base font-semibold shadow-sm mt-4"
              disabled={submitting}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Submitting..." : "Submit Response"}
            </Button>
          </div>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Powered by Universal Event Organization Platform
        </p>
      </div>
    </div>
  );
}

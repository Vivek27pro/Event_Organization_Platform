"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { importGuestsCsvAction } from "@/features/guests/actions";
import { parseAndValidateCsv, CsvParseResult } from "@/features/guests/schemas";
import { Upload, Download, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface CsvImportDialogProps {
  eventId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const SAMPLE_CSV_CONTENT = `name,email,phone,party_size,notes
Eleanor Vance,eleanor@example.com,+15551234567,2,VIP keynote speaker
Theodora Crain,theodora@example.com,+15557654321,1,Allergic to shellfish
Luke Sanderson,luke@example.com,,3,Needs wheelchair access
Nell Crain,nell@example.com,,1,`;

export function CsvImportDialog({
  eventId,
  isOpen,
  onClose,
  onSuccess,
}: CsvImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [csvContent, setCsvContent] = useState<string>("");
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    importedCount: number;
    skippedDuplicates: number;
    invalidCount: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    setError(null);
    setParseResult(null);
    setImportSummary(null);

    if (!selected) {
      setFile(null);
      setCsvContent("");
      return;
    }

    if (!selected.name.toLowerCase().endsWith(".csv") && selected.type !== "text/csv") {
      setError("Please select a valid CSV file (.csv format required).");
      setFile(null);
      return;
    }

    if (selected.size > 1_048_576) {
      setError("File size exceeds maximum allowed limit of 1MB.");
      setFile(null);
      return;
    }

    setFile(selected);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setCsvContent(content);
      try {
        const result = parseAndValidateCsv(content);
        setParseResult(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to parse CSV file.");
      }
    };
    reader.onerror = () => {
      setError("Failed to read the file.");
    };
    reader.readAsText(selected);
  }

  function handleDownloadSample() {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "guests_sample.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleConfirmImport() {
    if (!csvContent || !parseResult) return;
    setLoading(true);
    setError(null);

    try {
      const res = await importGuestsCsvAction(eventId, csvContent);
      if (!res.success) {
        setError(res.error || "Failed to import guests.");
        setLoading(false);
        return;
      }

      setImportSummary({
        importedCount: res.importedCount || 0,
        skippedDuplicates: res.skippedDuplicates || 0,
        invalidCount: res.invalidRows ? res.invalidRows.length : 0,
      });

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during import.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setFile(null);
    setCsvContent("");
    setParseResult(null);
    setImportSummary(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Import Guests from CSV</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto py-4 space-y-4 flex-1">
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>{error}</div>
            </div>
          )}

          {/* Success summary view */}
          {importSummary ? (
            <div className="space-y-4 rounded-lg bg-primary/5 border border-primary/20 p-5">
              <div className="flex items-center gap-2 text-primary font-medium text-base">
                <CheckCircle2 className="h-5 w-5" />
                <span>Import Completed Successfully</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="rounded-md bg-card p-3 border border-border">
                  <span className="text-muted-foreground block text-xs">Successfully Imported</span>
                  <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {importSummary.importedCount}
                  </span>
                </div>
                <div className="rounded-md bg-card p-3 border border-border">
                  <span className="text-muted-foreground block text-xs">Skipped Duplicates</span>
                  <span className="text-xl font-bold text-amber-600 dark:text-amber-400">
                    {importSummary.skippedDuplicates}
                  </span>
                </div>
                <div className="rounded-md bg-card p-3 border border-border">
                  <span className="text-muted-foreground block text-xs">Invalid Rows</span>
                  <span className="text-xl font-bold text-rose-600 dark:text-rose-400">
                    {importSummary.invalidCount}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Instructions and Sample Download */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-muted/40 p-3.5 border border-border text-sm">
                <div>
                  <p className="font-medium text-foreground">CSV Requirements:</p>
                  <p className="text-muted-foreground text-xs">
                    Columns: <code className="font-mono text-primary">name</code>, <code className="font-mono text-primary">email</code>, <code className="font-mono text-primary">phone</code>, <code className="font-mono text-primary">party_size</code>, <code className="font-mono text-primary">notes</code> (Max 1MB, 1000 rows).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadSample}
                  className="shrink-0 gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample CSV
                </Button>
              </div>

              {/* File Input */}
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-xl p-6 text-center hover:bg-muted/20 transition-colors">
                <FileText className="h-10 w-10 text-muted-foreground mb-2" />
                <label className="cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors">
                    Choose CSV File
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={handleFileSelect}
                  />
                </label>
                <p className="text-xs text-muted-foreground mt-2">
                  {file ? file.name : "or select a file from your computer"}
                </p>
              </div>

              {/* Preview table */}
              {parseResult && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground">
                      Found {parseResult.totalParsed} rows ({parseResult.validRows.length} valid, {parseResult.invalidRows.length} invalid)
                    </span>
                    {parseResult.duplicatesInFile > 0 && (
                      <span className="text-amber-500">
                        {parseResult.duplicatesInFile} duplicate emails in file
                      </span>
                    )}
                  </div>

                  {parseResult.invalidRows.length > 0 && (
                    <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 space-y-1.5 max-h-36 overflow-y-auto text-xs">
                      <p className="font-semibold text-destructive">Issues detected in some rows:</p>
                      {parseResult.invalidRows.slice(0, 10).map((inv, i) => (
                        <div key={i} className="text-destructive/90 flex gap-2">
                          <span className="font-mono">Row {inv.rowNumber}:</span>
                          <span>{inv.reason}</span>
                        </div>
                      ))}
                      {parseResult.invalidRows.length > 10 && (
                        <p className="text-muted-foreground italic">
                          ...and {parseResult.invalidRows.length - 10} more invalid rows.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="rounded-lg border border-border overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="py-2 px-3">Name</th>
                          <th className="py-2 px-3">Email</th>
                          <th className="py-2 px-3">Phone</th>
                          <th className="py-2 px-3">Party Size</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {parseResult.validRows.slice(0, 5).map((row, i) => (
                          <tr key={i} className="hover:bg-muted/30">
                            <td className="py-1.5 px-3 font-medium text-foreground">{row.name}</td>
                            <td className="py-1.5 px-3 text-muted-foreground">{row.email || "—"}</td>
                            <td className="py-1.5 px-3 text-muted-foreground">{row.phone || "—"}</td>
                            <td className="py-1.5 px-3 text-muted-foreground">{row.partySize}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parseResult.validRows.length > 5 && (
                      <div className="p-2 text-center text-xs text-muted-foreground bg-muted/20 border-t border-border">
                        Showing first 5 of {parseResult.validRows.length} valid rows.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border shrink-0">
          {importSummary ? (
            <Button
              type="button"
              onClick={() => {
                onClose();
                handleReset();
              }}
            >
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmImport}
                disabled={!parseResult || parseResult.validRows.length === 0 || loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Import ({parseResult ? parseResult.validRows.length : 0} Guests)
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminConfirmDialog } from "@/components/admin/admin-confirm-dialog";
import {
  updateReportStatusAction,
  suspendEventAction,
} from "@/features/admin/actions";
import { ReportStatus, ReportReasonCategory } from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  ExternalLink,
} from "lucide-react";

export interface AdminReportRow {
  id: string;
  eventId: string;
  eventName: string;
  eventPublicSlug: string | null;
  eventSuspended: boolean;
  reasonCategory: ReportReasonCategory;
  details: string | null;
  status: ReportStatus;
  reviewedByName: string | null;
  reviewedAt: Date | string | null;
  createdAt: Date | string;
}

interface AdminReportsViewProps {
  reports: AdminReportRow[];
}

export function AdminReportsView({ reports }: AdminReportsViewProps) {
  const [selectedReport, setSelectedReport] = useState<AdminReportRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<ReportStatus | null>(null);
  const [suspendTargetEvent, setSuspendTargetEvent] = useState<{ id: string; name: string } | null>(null);

  const handleClose = () => {
    setSelectedReport(null);
    setStatusTarget(null);
    setSuspendTargetEvent(null);
  };

  const getReasonBadge = (cat: ReportReasonCategory) => {
    switch (cat) {
      case "SCAM_OR_FRAUD":
        return <Badge variant="destructive" className="text-[10px]">Scam / Fraud</Badge>;
      case "SPAM":
        return <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/40">Spam</Badge>;
      case "INAPPROPRIATE":
        return <Badge variant="outline" className="text-[10px] text-rose-500 border-rose-500/40">Inappropriate</Badge>;
      case "MISLEADING":
        return <Badge variant="outline" className="text-[10px] text-orange-500 border-orange-500/40">Misleading</Badge>;
      default:
        return <Badge variant="outline" className="text-[10px]">Other</Badge>;
    }
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case "OPEN":
        return <Badge variant="destructive" className="text-xs">OPEN</Badge>;
      case "REVIEWED":
        return <Badge variant="outline" className="text-xs text-primary border-primary/40">REVIEWED</Badge>;
      case "ACTION_TAKEN":
        return <Badge variant="outline" className="text-xs text-emerald-500 border-emerald-500/40">ACTION TAKEN</Badge>;
      case "DISMISSED":
        return <Badge variant="outline" className="text-xs text-muted-foreground">DISMISSED</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {reports.map((r) => (
        <div
          key={r.id}
          className="p-5 rounded-xl border border-border bg-card space-y-4 shadow-sm"
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/70">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-base text-foreground">
                  {r.eventName}
                </span>
                {getReasonBadge(r.reasonCategory)}
                {r.eventSuspended && (
                  <Badge variant="destructive" className="text-[10px]">
                    Event Suspended
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Reported on {new Date(r.createdAt).toLocaleString()}
              </p>
            </div>
            <div>{getStatusBadge(r.status)}</div>
          </div>

          {/* Details Body */}
          <div className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Report Details (Plain Text)
            </span>
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-sm text-foreground whitespace-pre-wrap break-words font-sans">
              {r.details || <span className="text-muted-foreground italic">No additional details provided by reporter.</span>}
            </div>
          </div>

          {/* Review Info */}
          {r.reviewedAt && (
            <div className="text-xs text-muted-foreground bg-muted/20 p-2.5 rounded-md border border-border/50">
              Reviewed by <span className="font-medium text-foreground">{r.reviewedByName || "Admin"}</span> on{" "}
              {new Date(r.reviewedAt).toLocaleString()}
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
            <div className="flex items-center gap-2">
              {r.eventPublicSlug && !r.eventSuspended && (
                <Button
                  size="sm"
                  variant="ghost"
                  asChild
                  className="h-8 text-xs text-muted-foreground min-h-[36px]"
                >
                  <Link href={`/e/${r.eventPublicSlug}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5 mr-1" />
                    Public Page
                  </Link>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Suspend Event Action */}
              {!r.eventSuspended && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-destructive hover:bg-destructive/10 min-h-[36px]"
                  onClick={() => setSuspendTargetEvent({ id: r.eventId, name: r.eventName })}
                >
                  <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                  Suspend Event
                </Button>
              )}

              {/* Status Change Buttons */}
              {r.status === "OPEN" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs min-h-[36px]"
                  onClick={() => {
                    setSelectedReport(r);
                    setStatusTarget("REVIEWED");
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-primary" />
                  Mark Reviewed
                </Button>
              )}

              {r.status !== "ACTION_TAKEN" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 min-h-[36px]"
                  onClick={() => {
                    setSelectedReport(r);
                    setStatusTarget("ACTION_TAKEN");
                  }}
                >
                  <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                  Mark Action Taken
                </Button>
              )}

              {r.status !== "DISMISSED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-muted-foreground hover:bg-muted min-h-[36px]"
                  onClick={() => {
                    setSelectedReport(r);
                    setStatusTarget("DISMISSED");
                  }}
                >
                  <XCircle className="h-3.5 w-3.5 mr-1" />
                  Dismiss
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* Status Update Confirmation Modal */}
      {selectedReport && statusTarget && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Update Report Status: ${statusTarget}`}
          description={`Update report status for event "${selectedReport.eventName}". Required typed justification will be recorded in the audit log.`}
          actionLabel={`Mark as ${statusTarget}`}
          variant={statusTarget === "DISMISSED" ? "default" : "default"}
          reasonPlaceholder={`State reasoning for marking this report as ${statusTarget}...`}
          onConfirm={async (reason) => {
            return await updateReportStatusAction(selectedReport.id, statusTarget, reason);
          }}
        />
      )}

      {/* Suspend Event from Report Modal */}
      {suspendTargetEvent && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Suspend Event: ${suspendTargetEvent.name}`}
          description="Suspension immediately blocks public access (/e, /join, /rsvp, /f), disables new ticket sales & registrations, blocks door check-in, and flags the workspace with an alert banner."
          actionLabel="Suspend Event"
          variant="destructive"
          reasonPlaceholder="Specify moderation reason based on report findings..."
          onConfirm={async (reason) => {
            return await suspendEventAction(suspendTargetEvent.id, reason);
          }}
        />
      )}
    </div>
  );
}

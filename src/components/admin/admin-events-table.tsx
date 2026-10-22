"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminConfirmDialog } from "@/components/admin/admin-confirm-dialog";
import { suspendEventAction, unsuspendEventAction } from "@/features/admin/actions";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

export interface AdminEventRow {
  id: string;
  name: string;
  publicSlug: string | null;
  status: string;
  categoryName: string;
  ownerName: string | null;
  startsAt: Date | string | null;
  suspendedAt: Date | string | null;
  suspendedReason: string | null;
  guestsCount: number;
  ticketsCount: number;
  openReportsCount: number;
}

interface AdminEventsTableProps {
  events: AdminEventRow[];
}

export function AdminEventsTable({ events }: AdminEventsTableProps) {
  const [selectedEvent, setSelectedEvent] = useState<AdminEventRow | null>(null);
  const [actionType, setActionType] = useState<"suspend" | "unsuspend" | null>(null);

  const handleOpenAction = (event: AdminEventRow, type: "suspend" | "unsuspend") => {
    setSelectedEvent(event);
    setActionType(type);
  };

  const handleClose = () => {
    setSelectedEvent(null);
    setActionType(null);
  };

  return (
    <>
      {/* Mobile Card List (< sm screens) */}
      <div className="grid grid-cols-1 gap-3 sm:hidden">
        {events.map((ev) => {
          const isSuspended = Boolean(ev.suspendedAt);
          const isPubliclyAvailable =
            !isSuspended && ev.status === "PUBLISHED" && Boolean(ev.publicSlug);

          return (
            <div
              key={ev.id}
              className="p-4 rounded-xl border border-border bg-card space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">
                      {ev.name}
                    </span>
                    {ev.openReportsCount > 0 && (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                        {ev.openReportsCount} flag{ev.openReportsCount > 1 ? "s" : ""}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {ev.categoryName} • Organizer: {ev.ownerName || "Unknown"}
                  </p>
                </div>
                {isSuspended ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Suspended
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">
                    {ev.status}
                  </Badge>
                )}
              </div>

              {/* Counts Grid (Numbers only) */}
              <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground pt-1 border-t border-border/60">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground/80 block">Date</span>
                  <span className="text-foreground">
                    {ev.startsAt ? new Date(ev.startsAt).toLocaleDateString() : "TBD"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground/80 block">Guests</span>
                  <span className="font-medium text-foreground">{ev.guestsCount}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground/80 block">Tickets</span>
                  <span className="font-medium text-foreground">{ev.ticketsCount}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                {isPubliclyAvailable ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    asChild
                    className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Link href={`/e/${ev.publicSlug}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5 mr-1" />
                      View Public Page
                    </Link>
                  </Button>
                ) : (
                  <span className="text-[11px] text-muted-foreground italic">
                    Public page offline
                  </span>
                )}

                {isSuspended ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 px-3 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                    onClick={() => handleOpenAction(ev, "unsuspend")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                    Unsuspend
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 px-3 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => handleOpenAction(ev, "suspend")}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                    Suspend
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop / Tablet Table (>= sm screens) */}
      <div className="hidden sm:block overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm" role="table">
          <thead className="bg-muted/50 text-xs uppercase font-semibold text-muted-foreground border-b border-border">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Guests</th>
              <th className="px-4 py-3">Tickets</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {events.map((ev) => {
              const isSuspended = Boolean(ev.suspendedAt);
              const isPubliclyAvailable =
                !isSuspended && ev.status === "PUBLISHED" && Boolean(ev.publicSlug);

              return (
                <tr key={ev.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-foreground">{ev.name}</p>
                      {ev.openReportsCount > 0 && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                          {ev.openReportsCount} flag{ev.openReportsCount > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                    {ev.publicSlug && (
                      <p className="text-xs text-muted-foreground font-mono">/e/{ev.publicSlug}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {ev.categoryName}
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground font-medium">
                    {ev.ownerName || "Unknown"}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {ev.startsAt ? new Date(ev.startsAt).toLocaleDateString() : "TBD"}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-foreground">
                    {ev.guestsCount}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-foreground">
                    {ev.ticketsCount}
                  </td>
                  <td className="px-4 py-3">
                    {isSuspended ? (
                      <Badge variant="destructive" className="text-xs flex items-center gap-1 w-fit">
                        <AlertTriangle className="h-3 w-3" />
                        Suspended
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs w-fit">
                        {ev.status}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {isPubliclyAvailable && (
                      <Button
                        size="sm"
                        variant="ghost"
                        asChild
                        className="h-8 text-xs text-muted-foreground hover:text-foreground min-h-[36px]"
                      >
                        <Link href={`/e/${ev.publicSlug}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5 mr-1" />
                          View
                        </Link>
                      </Button>
                    )}

                    {isSuspended ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 min-h-[36px]"
                        onClick={() => handleOpenAction(ev, "unsuspend")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Unsuspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 min-h-[36px]"
                        onClick={() => handleOpenAction(ev, "suspend")}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                        Suspend
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Confirmation Dialogs */}
      {selectedEvent && actionType === "suspend" && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Suspend Event: ${selectedEvent.name}`}
          description="Suspension immediately blocks public access (/e, /join, /rsvp, /f), disables new ticket sales & registrations, blocks door check-in, and flags the workspace with an alert banner."
          actionLabel="Suspend Event"
          variant="destructive"
          reasonPlaceholder="Specify moderation reason (e.g. fraudulent activity, policy violation, spam event)..."
          onConfirm={async (reason) => {
            return await suspendEventAction(selectedEvent.id, reason);
          }}
        />
      )}

      {selectedEvent && actionType === "unsuspend" && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Unsuspend Event: ${selectedEvent.name}`}
          description="Restores full public access, enables ticket sales and registrations, and lifts workspace restrictions."
          actionLabel="Unsuspend Event"
          variant="default"
          reasonPlaceholder="Specify reason for unsuspending (e.g. verified legitimacy, organizer rectified compliance issue)..."
          onConfirm={async (reason) => {
            return await unsuspendEventAction(selectedEvent.id, reason);
          }}
        />
      )}
    </>
  );
}

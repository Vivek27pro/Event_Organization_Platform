"use client";

import { useState, useTransition } from "react";
import { GuestStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GuestDialog, GuestData } from "./guest-dialog";
import { GuestDeleteDialog } from "./guest-delete-dialog";
import { CsvImportDialog } from "./csv-import-dialog";
import {
  updateGuestAttendanceAction,
  sendSingleGuestInviteAction,
  sendBulkGuestInvitesAction,
  generateGuestInviteLinkAction,
} from "@/features/guests/actions";
import { calculateGuestStats } from "@/features/guests/schemas";
import {
  Search,
  Plus,
  Upload,
  Mail,
  Send,
  Link as LinkIcon,
  Check,
  Users,
} from "lucide-react";

export interface GuestItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  partySize: number;
  status: GuestStatus;
  notes: string | null;
  invitedAt: Date | string | null;
  respondedAt: Date | string | null;
  attendedAt: Date | string | null;
  source: string;
  createdAt: Date | string;
}

interface GuestsViewProps {
  eventId: string;
  initialGuests: GuestItem[];
  canManage: boolean;
}

export function GuestsView({
  eventId,
  initialGuests,
  canManage,
}: GuestsViewProps) {
  const [guests, setGuests] = useState<GuestItem[]>(initialGuests);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Dialog states
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestData | null>(null);
  const [deletingGuest, setDeletingGuest] = useState<{ id: string; name: string } | null>(null);
  const [isCsvOpen, setIsCsvOpen] = useState(false);

  // Invitation feedback states
  const [isPending, startTransition] = useTransition();
  const [copiedTokenGuestId, setCopiedTokenGuestId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Compute live stats bar
  const stats = calculateGuestStats(guests);

  const filteredGuests = guests.filter((g) => {
    const matchesSearch =
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      (g.email && g.email.toLowerCase().includes(search.toLowerCase())) ||
      (g.phone && g.phone.includes(search));

    const matchesStatus = statusFilter === "ALL" || g.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const uninvitedCount = guests.filter(
    (g) => g.status === GuestStatus.INVITED && !g.invitedAt && Boolean(g.email)
  ).length;

  async function handleSendSingleInvite(guestId: string) {
    setActionMessage(null);
    startTransition(async () => {
      const res = await sendSingleGuestInviteAction(guestId, eventId);
      if (res.success) {
        setGuests((prev) =>
          prev.map((g) => (g.id === guestId ? { ...g, invitedAt: new Date() } : g))
        );
        setActionMessage({ text: "Invitation sent successfully (check server console).", type: "success" });
      } else {
        setActionMessage({ text: res.error || "Failed to send invitation.", type: "error" });
      }
    });
  }

  async function handleCopyInviteLink(guestId: string) {
    setActionMessage(null);
    startTransition(async () => {
      const res = await generateGuestInviteLinkAction(guestId, eventId);
      if (res.success && res.inviteUrl) {
        navigator.clipboard.writeText(res.inviteUrl);
        setCopiedTokenGuestId(guestId);
        setTimeout(() => setCopiedTokenGuestId(null), 2500);
        setActionMessage({ text: "Personal RSVP link copied to clipboard!", type: "success" });
      } else {
        setActionMessage({ text: res.error || "Failed to generate RSVP link.", type: "error" });
      }
    });
  }

  async function handleSendBulkInvites() {
    setActionMessage(null);
    startTransition(async () => {
      const res = await sendBulkGuestInvitesAction(eventId);
      if (res.success) {
        setGuests((prev) =>
          prev.map((g) => (g.email && !g.invitedAt ? { ...g, invitedAt: new Date() } : g))
        );
        const remainingMsg = res.remainingCount && res.remainingCount > 0 ? ` (${res.remainingCount} remaining)` : "";
        const skippedMsg = res.skippedNoEmailCount ? ` (${res.skippedNoEmailCount} skipped without email)` : "";
        setActionMessage({
          text: `Sent ${res.sentCount} invitations!${remainingMsg}${skippedMsg}`,
          type: "success",
        });
      } else {
        setActionMessage({ text: res.error || "Failed to send bulk invitations.", type: "error" });
      }
    });
  }

  async function handleToggleAttendance(guestId: string, currentStatus: GuestStatus) {
    const nextStatus = currentStatus === GuestStatus.ATTENDED ? GuestStatus.NO_SHOW : GuestStatus.ATTENDED;
    startTransition(async () => {
      const res = await updateGuestAttendanceAction(guestId, eventId, nextStatus);
      if (res.success) {
        setGuests((prev) =>
          prev.map((g) =>
            g.id === guestId
              ? {
                  ...g,
                  status: nextStatus,
                  attendedAt: nextStatus === GuestStatus.ATTENDED ? new Date() : null,
                }
              : g
          )
        );
      }
    });
  }

  function getStatusBadge(status: GuestStatus) {
    switch (status) {
      case "CONFIRMED":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">Confirmed</Badge>;
      case "REGISTERED":
        return <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30">Registered</Badge>;
      case "ATTENDED":
        return <Badge className="bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30">Attended</Badge>;
      case "DECLINED":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">Declined</Badge>;
      case "NO_SHOW":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">No Show</Badge>;
      case "INVITED":
      default:
        return <Badge variant="outline" className="text-muted-foreground">Invited</Badge>;
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Guest List & RSVPs
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage attendees, send invitations, monitor confirmations, and track day-of attendance.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            {uninvitedCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSendBulkInvites}
                disabled={isPending}
                className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
              >
                <Send className="h-4 w-4" />
                Invite All ({uninvitedCount})
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCsvOpen(true)}
              className="gap-1.5"
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingGuest(null);
                setIsAddOpen(true);
              }}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Guest
            </Button>
          </div>
        )}
      </div>

      {actionMessage && (
        <div
          className={`rounded-lg p-3 text-sm flex items-center justify-between ${
            actionMessage.type === "success"
              ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
              : "bg-destructive/10 border border-destructive/20 text-destructive"
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs font-semibold hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Counts Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Total Guests</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-foreground">{stats.totalGuests}</span>
            <span className="text-xs text-muted-foreground">({stats.totalHeadcount} headcount)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Confirmed</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.byStatus.CONFIRMED.count}
            </span>
            <span className="text-xs text-muted-foreground">({stats.confirmedHeadcount} seats)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Registered (Link)</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-sky-600 dark:text-sky-400">
              {stats.byStatus.REGISTERED.count}
            </span>
            <span className="text-xs text-muted-foreground">({stats.registeredHeadcount} seats)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Attended</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats.byStatus.ATTENDED.count}
            </span>
            <span className="text-xs text-muted-foreground">({stats.attendedHeadcount} checked-in)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Invited (Pending)</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-muted-foreground">
              {stats.byStatus.INVITED.count}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-xs text-muted-foreground font-medium block">Declined / No Show</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {stats.declinedCount + stats.noShowCount}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search guests by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Statuses ({guests.length})</option>
            <option value={GuestStatus.CONFIRMED}>Confirmed ({stats.byStatus.CONFIRMED.count})</option>
            <option value={GuestStatus.REGISTERED}>Registered ({stats.byStatus.REGISTERED.count})</option>
            <option value={GuestStatus.INVITED}>Invited ({stats.byStatus.INVITED.count})</option>
            <option value={GuestStatus.ATTENDED}>Attended ({stats.byStatus.ATTENDED.count})</option>
            <option value={GuestStatus.DECLINED}>Declined ({stats.byStatus.DECLINED.count})</option>
            <option value={GuestStatus.NO_SHOW}>No Show ({stats.byStatus.NO_SHOW.count})</option>
          </select>
        </div>
      </div>

      {/* Guest Table / List */}
      {filteredGuests.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <div className="rounded-full bg-primary/10 p-3.5 text-primary mb-3">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            {guests.length === 0 ? "No guests yet" : "No guests match your search"}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm mb-5">
            {guests.length === 0
              ? "Start adding guests manually or import your guest roster from a CSV spreadsheet."
              : "Try adjusting your search terms or status filters to view guests."}
          </p>
          {canManage && guests.length === 0 && (
            <div className="flex items-center gap-3">
              <Button onClick={() => setIsAddOpen(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Add Guest
              </Button>
              <Button variant="outline" onClick={() => setIsCsvOpen(true)} className="gap-1.5">
                <Upload className="h-4 w-4" />
                Import CSV
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="py-3 px-4">Guest</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-center">Party Size</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Attendance</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredGuests.map((g) => (
                  <tr key={g.id} className="hover:bg-muted/20 transition-colors">
                    {/* Guest Name & Notes */}
                    <td className="py-3 px-4">
                      <div className="font-medium text-foreground">{g.name}</div>
                      {g.notes && (
                        <div className="text-xs text-muted-foreground italic truncate max-w-xs">
                          {g.notes}
                        </div>
                      )}
                    </td>

                    {/* Contact Info */}
                    <td className="py-3 px-4">
                      {g.email ? (
                        <div className="text-foreground">{g.email}</div>
                      ) : (
                        <div className="text-xs text-muted-foreground italic">No email</div>
                      )}
                      {g.phone && <div className="text-xs text-muted-foreground">{g.phone}</div>}
                    </td>

                    {/* Party Size */}
                    <td className="py-3 px-4 text-center font-medium">
                      {g.partySize}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      {getStatusBadge(g.status)}
                      {g.invitedAt && !g.respondedAt && (
                        <span className="block text-[11px] text-muted-foreground mt-0.5">
                          Invited
                        </span>
                      )}
                    </td>

                    {/* Quick Attendance Toggle */}
                    <td className="py-3 px-4">
                      {canManage ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleAttendance(g.id, g.status)}
                            disabled={isPending}
                            title={g.status === "ATTENDED" ? "Marked as attended. Click to toggle." : "Click to mark as attended"}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                              g.status === "ATTENDED"
                                ? "bg-green-500/20 text-green-700 dark:text-green-300"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            {g.status === "ATTENDED" ? "Attended" : "Check-in"}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {g.status === "ATTENDED" ? "Checked In" : "—"}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    {canManage && (
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Copy RSVP Link */}
                          <button
                            type="button"
                            onClick={() => handleCopyInviteLink(g.id)}
                            disabled={isPending}
                            title="Generate/Copy personal RSVP link"
                            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors"
                          >
                            {copiedTokenGuestId === g.id ? (
                              <Check className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <LinkIcon className="h-4 w-4" />
                            )}
                          </button>

                          {/* Send Single Invite */}
                          {g.email && (
                            <button
                              type="button"
                              onClick={() => handleSendSingleInvite(g.id)}
                              disabled={isPending}
                              title="Send email invitation"
                              className="p-1.5 text-muted-foreground hover:text-primary hover:bg-muted rounded-md transition-colors"
                            >
                              <Mail className="h-4 w-4" />
                            </button>
                          )}

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGuest(g);
                              setIsAddOpen(true);
                            }}
                            className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors"
                          >
                            Edit
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => setDeletingGuest({ id: g.id, name: g.name })}
                            className="px-2 py-1 text-xs text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <GuestDialog
        eventId={eventId}
        guest={editingGuest}
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setEditingGuest(null);
        }}
        onSuccess={() => window.location.reload()}
      />

      {deletingGuest && (
        <GuestDeleteDialog
          eventId={eventId}
          guestId={deletingGuest.id}
          guestName={deletingGuest.name}
          isOpen={true}
          onClose={() => setDeletingGuest(null)}
          onSuccess={() => {
            setGuests((prev) => prev.filter((g) => g.id !== deletingGuest.id));
            setDeletingGuest(null);
          }}
        />
      )}

      <CsvImportDialog
        eventId={eventId}
        isOpen={isCsvOpen}
        onClose={() => setIsCsvOpen(false)}
        onSuccess={() => window.location.reload()}
      />
    </div>
  );
}

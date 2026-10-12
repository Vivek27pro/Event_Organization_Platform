"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { updateTicketHolderNameAction } from "@/features/tickets/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ExternalLink,
  Edit2,
  Check,
  X,
  Loader2,
  AlertCircle,
  QrCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export interface OrderTicketItem {
  id: string;
  code: string;
  holderName: string;
  status: "VALID" | "CANCELLED" | "USED" | string;
  ticketType: {
    id: string;
    name: string;
  };
}

interface OrderTicketsListProps {
  orderToken: string;
  tickets: OrderTicketItem[];
  isEventStarted?: boolean;
}

export function OrderTicketsList({
  orderToken,
  tickets,
  isEventStarted = false,
}: OrderTicketsListProps) {
  const [ticketList, setTicketList] = useState(tickets);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleStartEdit(ticket: OrderTicketItem) {
    if (isEventStarted || ticket.status !== "VALID") return;
    setEditingTicketId(ticket.id);
    setEditName(ticket.holderName);
    setError(null);
    setSuccessMessage(null);
  }

  function handleCancelEdit() {
    setEditingTicketId(null);
    setEditName("");
    setError(null);
  }

  function handleSaveEdit(ticketId: string) {
    if (!editName.trim()) {
      setError("Holder name cannot be empty.");
      return;
    }
    if (editName.trim().length > 80) {
      setError("Holder name must be 80 characters or less.");
      return;
    }
    if (/[<>]/.test(editName)) {
      setError("Holder name cannot contain HTML characters.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await updateTicketHolderNameAction({
        orderToken,
        ticketId,
        holderName: editName.trim(),
      });

      if (res.success && res.updatedHolderName) {
        setTicketList((prev) =>
          prev.map((t) =>
            t.id === ticketId ? { ...t, holderName: res.updatedHolderName! } : t
          )
        );
        setEditingTicketId(null);
        setSuccessMessage("Ticket holder updated.");
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(res.error || "Failed to update holder name.");
      }
    });
  }

  return (
    <div className="space-y-4">
      {successMessage && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="divide-y divide-border/60">
        {ticketList.map((ticket, index) => {
          const isEditing = editingTicketId === ticket.id;
          const canEdit = !isEventStarted && ticket.status === "VALID";

          return (
            <div
              key={ticket.id}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    #{index + 1} {ticket.ticketType?.name || "Admission Pass"}
                  </span>

                  {ticket.status === "VALID" && (
                    <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[11px] py-0">
                      Valid
                    </Badge>
                  )}
                  {ticket.status === "USED" && (
                    <Badge variant="outline" className="text-blue-600 dark:text-blue-400 border-blue-500/30 text-[11px] py-0">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      Checked in
                    </Badge>
                  )}
                  {ticket.status === "CANCELLED" && (
                    <Badge variant="outline" className="text-destructive border-destructive/30 text-[11px] py-0">
                      <XCircle className="h-3 w-3 mr-1" />
                      Cancelled
                    </Badge>
                  )}
                </div>

                {/* Holder Name display or inline edit */}
                {isEditing ? (
                  <div className="flex items-center gap-2 pt-1 max-w-sm">
                    <Input
                      size={1}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={80}
                      disabled={isPending}
                      placeholder="Attendee Name (max 80 chars)"
                      className="h-8 text-xs font-normal"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleSaveEdit(ticket.id)}
                      disabled={isPending}
                      className="h-8 px-2.5 text-xs gap-1"
                    >
                      {isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleCancelEdit}
                      disabled={isPending}
                      className="h-8 px-2 text-xs"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>Holder:</span>
                    <strong className="text-foreground">{ticket.holderName}</strong>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(ticket)}
                        className="text-primary hover:underline inline-flex items-center gap-1 text-[11px] ml-1 font-medium"
                        title="Edit holder name before event starts"
                      >
                        <Edit2 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* View Ticket Pass Link */}
              <div className="shrink-0">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs w-full sm:w-auto"
                >
                  <Link href={`/t/${ticket.code}`} target="_blank" rel="noopener noreferrer">
                    <QrCode className="h-3.5 w-3.5 text-primary" />
                    <span>View Digital Ticket</span>
                    <ExternalLink className="h-3 w-3 text-muted-foreground" />
                  </Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

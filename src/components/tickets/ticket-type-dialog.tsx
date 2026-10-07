"use client";

import { useState, useTransition } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { createTicketTypeAction, updateTicketTypeAction } from "@/features/tickets/actions";
import { Plus, Trash2, Loader2, AlertCircle } from "lucide-react";
import Link from "next/link";

export interface TicketTypeData {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  quantityTotal: number;
  maxPerOrder: number;
  saleStartsAt: string | Date | null;
  saleEndsAt: string | Date | null;
  benefits: unknown;
  isActive: boolean;
  soldCount?: number;
}

interface TicketTypeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  paymentType: "FREE" | "PAID";
  ticketType?: TicketTypeData | null;
}

export function TicketTypeDialog({
  open,
  onOpenChange,
  eventId,
  paymentType,
  ticketType,
}: TicketTypeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        {open && (
          <TicketTypeFormInner
            key={ticketType ? ticketType.id : "new"}
            eventId={eventId}
            paymentType={paymentType}
            ticketType={ticketType}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TicketTypeFormInner({
  eventId,
  paymentType,
  ticketType,
  onClose,
}: {
  eventId: string;
  paymentType: "FREE" | "PAID";
  ticketType?: TicketTypeData | null;
  onClose: () => void;
}) {
  const isEditing = Boolean(ticketType);

  const [name, setName] = useState(ticketType?.name || "");
  const [description, setDescription] = useState(ticketType?.description || "");
  const [priceRupees, setPriceRupees] = useState(
    ticketType ? String(ticketType.pricePaise / 100) : "0"
  );
  const [quantityTotal, setQuantityTotal] = useState(
    ticketType ? String(ticketType.quantityTotal) : "100"
  );
  const [maxPerOrder, setMaxPerOrder] = useState(
    ticketType ? String(ticketType.maxPerOrder) : "10"
  );

  const initialStarts = ticketType?.saleStartsAt
    ? new Date(ticketType.saleStartsAt).toISOString().slice(0, 16)
    : "";
  const initialEnds = ticketType?.saleEndsAt
    ? new Date(ticketType.saleEndsAt).toISOString().slice(0, 16)
    : "";

  const [saleStartsAt, setSaleStartsAt] = useState(initialStarts);
  const [saleEndsAt, setSaleEndsAt] = useState(initialEnds);

  const initialBenefits = Array.isArray(ticketType?.benefits)
    ? (ticketType.benefits as string[])
    : [];
  const [benefits, setBenefits] = useState<string[]>(initialBenefits);
  const [newBenefit, setNewBenefit] = useState("");

  const [isActive, setIsActive] = useState(ticketType ? ticketType.isActive : true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isFreeEvent = paymentType === "FREE";

  function handleAddBenefit() {
    if (!newBenefit.trim()) return;
    if (benefits.length >= 10) return;
    setBenefits([...benefits, newBenefit.trim().slice(0, 100)]);
    setNewBenefit("");
  }

  function handleRemoveBenefit(index: number) {
    setBenefits(benefits.filter((_, i) => i !== index));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const priceNum = parseFloat(priceRupees);
    if (isNaN(priceNum) || priceNum < 0) {
      setError("Price must be a positive number or 0 for free.");
      return;
    }
    const pricePaise = Math.round(priceNum * 100);

    if (isFreeEvent && pricePaise > 0) {
      setError("This event is marked as Free. Free events cannot have paid tickets.");
      return;
    }

    const qtyNum = parseInt(quantityTotal, 10);
    if (isNaN(qtyNum) || qtyNum < 1 || qtyNum > 100000) {
      setError("Total quantity must be between 1 and 100,000.");
      return;
    }

    if (ticketType?.soldCount && qtyNum < ticketType.soldCount) {
      setError(
        `Total quantity cannot be less than tickets already sold (${ticketType.soldCount}).`
      );
      return;
    }

    const maxOrderNum = parseInt(maxPerOrder, 10);
    if (isNaN(maxOrderNum) || maxOrderNum < 1 || maxOrderNum > 10) {
      setError("Max tickets per order must be between 1 and 10.");
      return;
    }

    if (saleStartsAt && saleEndsAt) {
      if (new Date(saleEndsAt).getTime() < new Date(saleStartsAt).getTime()) {
        setError("Sale end date cannot be earlier than sale start date.");
        return;
      }
    }

    startTransition(async () => {
      if (isEditing && ticketType) {
        const res = await updateTicketTypeAction({
          id: ticketType.id,
          eventId,
          name: name.trim(),
          description: description.trim() || null,
          pricePaise,
          quantityTotal: qtyNum,
          maxPerOrder: maxOrderNum,
          saleStartsAt: saleStartsAt ? new Date(saleStartsAt).toISOString() : null,
          saleEndsAt: saleEndsAt ? new Date(saleEndsAt).toISOString() : null,
          benefits,
          isActive,
        });

        if (res.success) {
          onClose();
        } else {
          setError(res.error || "Failed to update ticket type");
        }
      } else {
        const res = await createTicketTypeAction({
          eventId,
          name: name.trim(),
          description: description.trim() || null,
          pricePaise,
          quantityTotal: qtyNum,
          maxPerOrder: maxOrderNum,
          saleStartsAt: saleStartsAt ? new Date(saleStartsAt).toISOString() : null,
          saleEndsAt: saleEndsAt ? new Date(saleEndsAt).toISOString() : null,
          benefits,
          isActive,
        });

        if (res.success) {
          onClose();
        } else {
          setError(res.error || "Failed to create ticket type");
        }
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit Ticket Type" : "Add Ticket Type"}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Update ticket details. Price changes apply only to future orders."
            : "Create a new ticket tier for attendees (e.g. Free Pass, General Admission)."}
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="p-3 text-xs bg-destructive/10 border border-destructive/20 text-destructive rounded-md flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isFreeEvent && (
        <div className="p-3 text-xs bg-muted/60 border border-border text-muted-foreground rounded-md flex items-center justify-between">
          <span>This event is configured as <strong>Free</strong>. Ticket price is locked to ₹0.</span>
          <Link
            href={`/dashboard/events/${eventId}/settings`}
            className="text-primary hover:underline font-semibold ml-2 shrink-0"
          >
            Change in Settings →
          </Link>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="ticket-name" className="text-xs font-semibold">
          Ticket Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="ticket-name"
          placeholder="e.g. General Admission, VIP Pass, Early Bird"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ticket-desc" className="text-xs font-semibold">
          Description (Optional)
        </Label>
        <Textarea
          id="ticket-desc"
          placeholder="What is included in this ticket type?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
          rows={2}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ticket-price" className="text-xs font-semibold">
            Price (₹) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="ticket-price"
            type="number"
            min="0"
            max="100000"
            step="1"
            disabled={isFreeEvent}
            value={isFreeEvent ? "0" : priceRupees}
            onChange={(e) => setPriceRupees(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ticket-qty" className="text-xs font-semibold">
            Total Quantity <span className="text-destructive">*</span>
          </Label>
          <Input
            id="ticket-qty"
            type="number"
            min={ticketType?.soldCount || 1}
            max="100000"
            value={quantityTotal}
            onChange={(e) => setQuantityTotal(e.target.value)}
            required
          />
          {ticketType?.soldCount ? (
            <p className="text-[10px] text-muted-foreground">
              {ticketType.soldCount} already sold
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ticket-max" className="text-xs font-semibold">
            Max Per Order
          </Label>
          <Input
            id="ticket-max"
            type="number"
            min="1"
            max="10"
            value={maxPerOrder}
            onChange={(e) => setMaxPerOrder(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="sale-start" className="text-xs font-semibold">
            Sale Starts At (Optional)
          </Label>
          <Input
            id="sale-start"
            type="datetime-local"
            value={saleStartsAt}
            onChange={(e) => setSaleStartsAt(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sale-end" className="text-xs font-semibold">
            Sale Ends At (Optional)
          </Label>
          <Input
            id="sale-end"
            type="datetime-local"
            value={saleEndsAt}
            onChange={(e) => setSaleEndsAt(e.target.value)}
          />
        </div>
      </div>

      {/* Benefits List */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold">Benefits / Perks (Up to 10)</Label>
        <div className="flex items-center gap-2">
          <Input
            placeholder="e.g. Free refreshment, Front-row seating"
            value={newBenefit}
            onChange={(e) => setNewBenefit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddBenefit();
              }
            }}
            maxLength={100}
            className="text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddBenefit}
            disabled={!newBenefit.trim() || benefits.length >= 10}
            className="shrink-0"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
        </div>

        {benefits.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {benefits.map((b, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-2.5 py-1.5 bg-muted/40 border border-border rounded-md text-xs"
              >
                <span className="truncate pr-2">• {b}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveBenefit(idx)}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active status */}
      <div className="flex items-center gap-2 pt-2 border-t border-border">
        <input
          type="checkbox"
          id="ticket-active"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="rounded border-border text-primary focus:ring-primary h-4 w-4"
        />
        <Label htmlFor="ticket-active" className="text-xs font-medium cursor-pointer">
          Ticket type is active and available for public selection
        </Label>
      </div>

      <DialogFooter className="pt-3">
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Saving...
            </>
          ) : isEditing ? (
            "Save Changes"
          ) : (
            "Create Ticket Type"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

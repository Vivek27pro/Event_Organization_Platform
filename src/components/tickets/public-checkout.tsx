"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { createFreeOrderAction } from "@/features/tickets/actions";
import { formatTicketPrice, MAX_TICKETS_PER_ORDER } from "@/features/tickets/validation";
import {
  Ticket,
  Check,
  AlertCircle,
  Loader2,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export interface PublicTicketTypeInfo {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  benefits: string[];
  remaining: number;
  maxPerOrder: number;
  isAvailable: boolean;
  unavailableReason?: string;
}

interface PublicCheckoutProps {
  eventId: string;
  eventName: string;
  isEventEnded: boolean;
  ticketTypes: PublicTicketTypeInfo[];
}

export function PublicCheckout({
  eventId,
  isEventEnded,
  ticketTypes,
}: PublicCheckoutProps) {
  const router = useRouter();

  // Quantities selected per ticket type
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [idempotencyKey] = useState(
    () =>
      `order_${Date.now()}_${Math.random().toString(36).slice(2, 12)}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalSelectedTickets = useMemo(() => {
    return Object.values(quantities).reduce((sum, q) => sum + (q || 0), 0);
  }, [quantities]);

  const selectedItems = useMemo(() => {
    return Object.entries(quantities)
      .filter(([, q]) => q > 0)
      .map(([ticketTypeId, quantity]) => ({ ticketTypeId, quantity }));
  }, [quantities]);

  function handleQuantityChange(ticketTypeId: string, qty: number) {
    setQuantities((prev) => ({
      ...prev,
      [ticketTypeId]: Math.max(0, qty),
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (totalSelectedTickets < 1) {
      setError("Please select at least one ticket to continue.");
      return;
    }

    if (totalSelectedTickets > MAX_TICKETS_PER_ORDER) {
      setError(`You can order a maximum of ${MAX_TICKETS_PER_ORDER} tickets at a time.`);
      return;
    }

    if (!buyerName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!buyerEmail.trim() || !buyerEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    startTransition(async () => {
      const res = await createFreeOrderAction({
        eventId,
        buyerName: buyerName.trim(),
        buyerEmail: buyerEmail.trim().toLowerCase(),
        buyerPhone: buyerPhone.trim() || null,
        items: selectedItems,
        idempotencyKey: idempotencyKey || `fallback_${Date.now()}`,
        honeypot,
      });

      if (res.success && res.redirectUrl) {
        router.push(res.redirectUrl);
      } else {
        setError(res.error || "Failed to process your order. Please try again.");
      }
    });
  }

  if (isEventEnded) {
    return (
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardContent className="py-8 text-center space-y-2">
          <Clock className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-base font-semibold text-foreground">
            Ticket Sales Closed
          </p>
          <p className="text-xs text-muted-foreground">
            This event has already concluded. Registrations are no longer accepted.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (ticketTypes.length === 0) {
    return (
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardContent className="py-8 text-center space-y-2">
          <Ticket className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-base font-semibold text-foreground">
            No Tickets Currently Available
          </p>
          <p className="text-xs text-muted-foreground">
            Ticket types have not yet been released for this event. Check back soon!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" />
          <span>Tickets & Registration</span>
        </h2>
        <p className="text-xs text-muted-foreground">
          Select your tickets below to register. Registration confirmation will be sent directly to your email.
        </p>
      </div>

      {error && (
        <div className="p-3 text-xs bg-destructive/10 border border-destructive/20 text-destructive rounded-lg flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Ticket Selection Grid */}
      <div className="space-y-3">
        {ticketTypes.map((tt) => {
          const isPaid = tt.pricePaise > 0;
          const currentQty = quantities[tt.id] || 0;
          const maxAllowed = Math.min(tt.maxPerOrder, tt.remaining);

          return (
            <div
              key={tt.id}
              className={`p-4 rounded-xl border transition-all ${
                currentQty > 0
                  ? "border-primary/50 bg-primary/5"
                  : "border-border/80 bg-card/60"
              } backdrop-blur-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground text-sm sm:text-base">
                    {tt.name}
                  </span>
                  <Badge
                    variant={tt.pricePaise === 0 ? "secondary" : "default"}
                    className="text-xs font-semibold"
                  >
                    {formatTicketPrice(tt.pricePaise)}
                  </Badge>

                  {isPaid ? (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      Online payment coming soon
                    </Badge>
                  ) : null}

                  {!tt.isAvailable && (
                    <Badge variant="secondary" className="text-[10px] text-amber-600 dark:text-amber-400">
                      {tt.unavailableReason || "Unavailable"}
                    </Badge>
                  )}
                </div>

                {tt.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {tt.description}
                  </p>
                )}

                {tt.benefits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tt.benefits.map((b, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted/60 text-[10px] text-muted-foreground"
                      >
                        <Check className="h-3 w-3 text-primary" />
                        <span>{b}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Quantity selector */}
              <div className="flex items-center sm:flex-col items-end gap-1 shrink-0">
                {isPaid ? (
                  <span className="text-xs text-muted-foreground italic">
                    Paid ticket (Phase 6B)
                  </span>
                ) : !tt.isAvailable ? (
                  <span className="text-xs text-muted-foreground font-medium">
                    {tt.unavailableReason || "Sold Out"}
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`qty-${tt.id}`} className="text-xs text-muted-foreground sm:sr-only">
                      Quantity:
                    </Label>
                    <select
                      id={`qty-${tt.id}`}
                      value={currentQty}
                      onChange={(e) =>
                        handleQuantityChange(tt.id, parseInt(e.target.value, 10))
                      }
                      disabled={isPending}
                      className="h-9 px-3 rounded-md border border-input bg-background text-sm font-medium text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                    >
                      {Array.from({ length: maxAllowed + 1 }).map((_, i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!isPaid && tt.isAvailable && tt.remaining <= 10 && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    Only {tt.remaining} left
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Checkout Form */}
      {totalSelectedTickets > 0 && (
        <Card className="border-primary/40 bg-card/80 backdrop-blur-md shadow-md animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Attendee Information</span>
              </CardTitle>
              <Badge variant="outline" className="text-xs font-semibold">
                {totalSelectedTickets} ticket{totalSelectedTickets > 1 ? "s" : ""} selected · Free
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Enter your contact details to complete registration and receive access passes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Silent honeypot for spam bots */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                style={{ display: "none" }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="buyer-name" className="text-xs font-semibold">
                    Full Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="buyer-name"
                    placeholder="e.g. John Doe"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    required
                    maxLength={120}
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="buyer-email" className="text-xs font-semibold">
                    Email Address <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="buyer-email"
                    type="email"
                    placeholder="e.g. john@example.com"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    required
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="buyer-phone" className="text-xs font-semibold">
                  Phone Number (Optional)
                </Label>
                <Input
                  id="buyer-phone"
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  maxLength={30}
                  disabled={isPending}
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span>Instant confirmation · No password required</span>
                </div>

                <Button
                  type="submit"
                  size="default"
                  disabled={isPending || totalSelectedTickets === 0}
                  className="gap-2 font-semibold shadow-xs"
                  style={{
                    backgroundColor: "var(--event-accent)",
                    color: "var(--event-accent-foreground)",
                  }}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Confirming Tickets...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete Free Registration</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

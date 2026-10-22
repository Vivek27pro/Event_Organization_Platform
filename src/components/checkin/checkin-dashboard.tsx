"use client";

import { useState, useEffect, useTransition, useCallback } from "react";
import {
  checkInTicketAction,
  undoTicketCheckInAction,
  searchCheckInGuestsAction,
  checkInGuestAction,
  getCheckInCountersAction,
  CheckInTicketResult,
  CheckInCounters,
  GuestCheckInItem,
} from "@/features/checkin/actions";
import { isValidTicketCode } from "@/features/checkin/schemas";
import { QrCameraScanner } from "./qr-camera-scanner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  QrCode,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldAlert,
  RotateCcw,
  Clock,
  UserCheck,
  Loader2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";

interface CheckInDashboardProps {
  eventId: string;
  eventName: string;
  userRole: string;
  isOwnerOrManager: boolean;
  canCheckInGuests: boolean;
  isEventCancelled: boolean;
  isNotTodayWarning: boolean;
  eventWarningMessage?: string;
  initialCounters: CheckInCounters;
}

export function CheckInDashboard({
  eventId,
  eventName,
  userRole,
  isOwnerOrManager,
  canCheckInGuests,
  isEventCancelled,
  isNotTodayWarning,
  eventWarningMessage,
  initialCounters,
}: CheckInDashboardProps) {
  const [activeTab, setActiveTab] = useState<"tickets" | "guests">("tickets");
  const [manualCode, setManualCode] = useState("");
  const [scanResult, setScanResult] = useState<CheckInTicketResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [counters, setCounters] = useState<CheckInCounters>(initialCounters);

  // Undo modal state
  const [undoingTicket, setUndoingTicket] = useState<{ id: string; name: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Guest list search state
  const [guestQuery, setGuestQuery] = useState("");
  const [guestResults, setGuestResults] = useState<GuestCheckInItem[]>([]);
  const [isSearchingGuests, setIsSearchingGuests] = useState(false);
  const [guestFeedback, setGuestFeedback] = useState<string | null>(null);

  // Live polling every 10 seconds for check-in counters & recent check-ins
  const refreshCounters = useCallback(async () => {
    try {
      const res = await getCheckInCountersAction(eventId);
      if (res.success && res.data) {
        setCounters(res.data);
      }
    } catch {}
  }, [eventId]);

  useEffect(() => {
    const timer = setInterval(() => {
      refreshCounters();
    }, 10_000);

    return () => clearInterval(timer);
  }, [refreshCounters]);

  // Handle ticket check-in (from camera scan or manual code entry)
  const processTicketCode = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed || isProcessing || isEventCancelled) return;

      setIsProcessing(true);

      // Client-side pattern check before touching database
      if (!isValidTicketCode(trimmed)) {
        setScanResult({
          status: "NOT_FOUND",
          message: "Ticket not valid for this event",
        });
        setIsProcessing(false);
        return;
      }

      const result = await checkInTicketAction(eventId, trimmed);
      setScanResult(result);
      setManualCode("");
      setIsProcessing(false);

      if (result.status === "SUCCESS") {
        refreshCounters();
      }
    },
    [eventId, isProcessing, isEventCancelled, refreshCounters]
  );

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (manualCode.trim()) {
      processTicketCode(manualCode);
    }
  }

  // Handle undo ticket check-in
  function handleConfirmUndo() {
    if (!undoingTicket) return;

    startTransition(async () => {
      const res = await undoTicketCheckInAction(eventId, undoingTicket.id);
      if (res.success) {
        setUndoingTicket(null);
        setScanResult(null);
        refreshCounters();
      }
    });
  }

  // Handle guest search
  const handleGuestSearch = useCallback(
    async (q: string) => {
      setGuestQuery(q);
      const queryTrimmed = q.trim();
      if (queryTrimmed.length < 2) {
        setGuestResults([]);
        return;
      }

      setIsSearchingGuests(true);
      const res = await searchCheckInGuestsAction(eventId, queryTrimmed);
      setIsSearchingGuests(false);

      if (res.success && res.guests) {
        setGuestResults(res.guests);
      }
    },
    [eventId]
  );

  // Handle guest door check-in
  async function handleCheckInGuest(guestId: string) {
    setGuestFeedback(null);
    const res = await checkInGuestAction(eventId, guestId);
    if (res.success && res.guest) {
      setGuestResults((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, status: "ATTENDED", attendedAt: new Date() } : g))
      );
      setGuestFeedback(`Marked ${res.guest.name} as ATTENDED`);
      refreshCounters();
    }
  }

  const checkedPercentage = Math.round(
    (counters.checkedInTickets / (counters.totalTickets || 1)) * 100
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Event Warnings */}
      {isEventCancelled && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive flex items-center gap-3">
          <XCircle className="h-6 w-6 shrink-0" />
          <div>
            <h4 className="text-sm font-bold">Event Cancelled</h4>
            <p className="text-xs">This event has been cancelled. Attendee check-in is strictly blocked.</p>
          </div>
        </div>
      )}

      {isNotTodayWarning && !isEventCancelled && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider">Event-Day Timing Notice</h4>
            <p className="text-xs">{eventWarningMessage || "This event is not happening today."}</p>
          </div>
        </div>
      )}

      {/* Live Check-in Counters Header */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 text-primary" />
                  <span>Door Check-in · {eventName}</span>
                </span>
                <span className="font-bold text-foreground">
                  {counters.checkedInTickets} of {counters.totalTickets} checked in ({checkedPercentage}%)
                </span>
              </div>
              {/* Progress bar */}
              <div className="w-full bg-muted/60 h-3 rounded-full overflow-hidden border border-border">
                <div
                  className="bg-primary h-full transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(checkedPercentage, 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6 sm:border-l border-border/80 sm:pl-6 text-xs">
              <div className="text-left sm:text-right">
                <span className="text-muted-foreground block">Guests Attended</span>
                <span className="text-2xl font-black text-foreground">
                  {counters.attendedGuests}
                </span>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-muted-foreground block">Staff Role</span>
                <Badge variant="outline" className="text-xs font-semibold py-0.5">
                  {userRole}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation Switcher between Ticket Scan & Guest List */}
      <div className="flex rounded-xl bg-muted/60 p-1 border border-border/80">
        <button
          type="button"
          onClick={() => {
            setActiveTab("tickets");
            setScanResult(null);
          }}
          className={`flex-1 py-3 px-4 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 min-h-[48px] ${
            activeTab === "tickets"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <QrCode className="h-4 w-4 text-primary" />
          <span>Scan Tickets</span>
        </button>

        {canCheckInGuests && (
          <button
            type="button"
            onClick={() => {
              setActiveTab("guests");
              setScanResult(null);
            }}
            className={`flex-1 py-3 px-4 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 min-h-[48px] ${
              activeTab === "guests"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-4 w-4 text-primary" />
            <span>Guest List Door Check-in</span>
          </button>
        )}
      </div>

      {/* TAB 1: Scan Tickets */}
      {activeTab === "tickets" && (
        <div className="space-y-6">
          {/* Prominent High-Contrast Scan Result Banner */}
          {scanResult && (
            <div
              className={`p-6 rounded-2xl border text-center space-y-3 transition-all animate-in fade-in zoom-in-95 duration-200 ${
                scanResult.status === "SUCCESS"
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-950 dark:text-emerald-100"
                  : scanResult.status === "USED"
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-950 dark:text-amber-100"
                  : "bg-destructive/15 border-destructive/40 text-destructive-foreground"
              }`}
            >
              {/* Color-blind friendly icon */}
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto border shadow-sm">
                {scanResult.status === "SUCCESS" && (
                  <div className="bg-emerald-500 text-white rounded-full p-3">
                    <CheckCircle2 className="h-10 w-10" />
                  </div>
                )}
                {scanResult.status === "USED" && (
                  <div className="bg-amber-500 text-white rounded-full p-3">
                    <AlertCircle className="h-10 w-10" />
                  </div>
                )}
                {scanResult.status === "CANCELLED" && (
                  <div className="bg-destructive text-white rounded-full p-3">
                    <XCircle className="h-10 w-10" />
                  </div>
                )}
                {scanResult.status === "NOT_FOUND" && (
                  <div className="bg-destructive text-white rounded-full p-3">
                    <ShieldAlert className="h-10 w-10" />
                  </div>
                )}
              </div>

              {/* Status Header & Text */}
              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tight uppercase">
                  {scanResult.status === "SUCCESS" && "CHECKED IN"}
                  {scanResult.status === "USED" && "ALREADY CHECKED IN"}
                  {scanResult.status === "CANCELLED" && "TICKET CANCELLED"}
                  {scanResult.status === "NOT_FOUND" && "TICKET NOT VALID"}
                </h2>

                {scanResult.holderName && (
                  <p className="text-lg font-bold text-foreground">
                    {scanResult.holderName}
                  </p>
                )}

                {scanResult.ticketTypeName && (
                  <p className="text-xs font-semibold opacity-90">
                    Tier: {scanResult.ticketTypeName}
                    {scanResult.shortCode && ` • Pass #${scanResult.shortCode}`}
                  </p>
                )}

                {scanResult.status === "USED" && scanResult.checkedInAt && (
                  <p className="text-xs opacity-90 pt-1">
                    Checked in at {new Date(scanResult.checkedInAt).toLocaleTimeString()} by{" "}
                    <strong>{scanResult.staffName || "Staff"}</strong>
                  </p>
                )}

                {scanResult.status === "NOT_FOUND" && (
                  <p className="text-xs opacity-90">
                    This ticket code was not found or belongs to another event.
                  </p>
                )}

                {scanResult.isNotTodayWarning && (
                  <div className="inline-block mt-2 px-3 py-1 bg-amber-500/20 text-amber-700 dark:text-amber-300 rounded-full text-[11px] font-semibold border border-amber-500/30">
                    Event-Day Notice: Event not scheduled today
                  </div>
                )}
              </div>

              <div className="pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setScanResult(null)}
                  className="text-xs font-semibold"
                >
                  Dismiss / Next Scan
                </Button>
              </div>
            </div>
          )}

          {/* Scanner & Manual Input Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Input 1: Camera Scanner */}
            <Card className="border-border/80 bg-card/60 backdrop-blur-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-base flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  <span>Camera Scanner</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Point camera at attendee QR code on phone screen or paper ticket
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <QrCameraScanner
                  onScan={processTicketCode}
                  isPaused={isProcessing || !!scanResult || isEventCancelled}
                />
              </CardContent>
            </Card>

            {/* Input 2: Manual Code Input / USB Scanner Input */}
            <Card className="border-border/80 bg-card/60 backdrop-blur-xs flex flex-col justify-between">
              <div>
                <CardHeader className="pb-3 border-b border-border/60">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Search className="h-4 w-4 text-primary" />
                    <span>Type or USB Scan Code</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Type or paste ticket code. Also supports handheld USB barcode scanners.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <form onSubmit={handleManualSubmit} className="space-y-3">
                    <div className="space-y-1.5">
                      <Input
                        placeholder="Enter ticket code (e.g. 24-character code)..."
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        disabled={isProcessing || isEventCancelled}
                        className="text-sm font-mono h-11"
                        autoFocus
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Press Enter to check in immediately.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      disabled={isProcessing || !manualCode.trim() || isEventCancelled}
                      className="w-full h-11 text-sm font-semibold gap-2"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Checking In...</span>
                        </>
                      ) : (
                        <>
                          <span>Check In Pass</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </div>

              <div className="p-4 bg-muted/30 border-t border-border/60 text-[11px] text-muted-foreground rounded-b-xl space-y-1">
                <span className="font-semibold block text-foreground">Door Staff Guidelines:</span>
                <p>• Verify the attendee&apos;s name matches their photo ID if required by the organizer.</p>
                <p>• Each ticket can only be checked in once. Second scans trigger an alert with staff details.</p>
              </div>
            </Card>
          </div>

          {/* Recent Check-ins List (last 20) */}
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    <span>Recent Door Check-ins (Last 20)</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Real-time log of attendees admitted at the entrance
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={refreshCounters}
                  className="h-8 text-xs text-muted-foreground"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  <span>Refresh</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {counters.recentCheckIns.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  No check-ins recorded yet. Attendees will appear here as they are scanned.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {counters.recentCheckIns.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{item.holderName}</span>
                          <Badge variant="outline" className="text-[10px] py-0">
                            {item.ticketTypeName}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground text-[11px]">
                          Admitted {item.checkedInAt ? new Date(item.checkedInAt).toLocaleTimeString() : "Just now"} by{" "}
                          <span className="text-foreground">{item.staffName}</span>
                        </p>
                      </div>

                      {isOwnerOrManager && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setUndoingTicket({ id: item.id, name: item.holderName })}
                          className="h-7 text-xs text-muted-foreground hover:text-destructive"
                        >
                          <RotateCcw className="h-3 w-3 mr-1" />
                          <span>Undo</span>
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Guest List Check-in */}
      {activeTab === "guests" && canCheckInGuests && (
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <span>Guest List Door Search</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Search attendee names or contact details to check in VIPs and RSVP guests
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search guest by name, email, or phone (min 2 characters)..."
                value={guestQuery}
                onChange={(e) => handleGuestSearch(e.target.value)}
                className="pl-9 h-11 text-sm"
              />
            </div>

            {guestFeedback && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{guestFeedback}</span>
              </div>
            )}

            {isSearchingGuests && (
              <div className="text-center py-6 text-xs text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Searching guest roster...</span>
              </div>
            )}

            {!isSearchingGuests && guestQuery.trim().length >= 2 && guestResults.length === 0 && (
              <div className="text-center py-8 text-xs text-muted-foreground">
                No guests found matching &quot;{guestQuery}&quot;.
              </div>
            )}

            {!isSearchingGuests && guestResults.length > 0 && (
              <div className="divide-y divide-border/60 border border-border/80 rounded-xl overflow-hidden bg-card/40">
                {guestResults.map((guest) => {
                  const isAttended = guest.status === "ATTENDED";

                  return (
                    <div
                      key={guest.id}
                      className="p-3 sm:p-4 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground text-sm">{guest.name}</span>
                          <Badge variant="outline" className="text-[11px] py-0">
                            Party of {guest.partySize}
                          </Badge>
                          {isAttended ? (
                            <Badge variant="secondary" className="text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30 text-[10px] py-0">
                              <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
                              Attended
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] py-0">
                              {guest.status}
                            </Badge>
                          )}
                        </div>
                        {isAttended && guest.attendedAt && (
                          <p className="text-[11px] text-muted-foreground">
                            Checked in at {new Date(guest.attendedAt).toLocaleTimeString()}
                          </p>
                        )}
                      </div>

                      {!isAttended && (
                        <Button
                          size="sm"
                          onClick={() => handleCheckInGuest(guest.id)}
                          className="h-8 text-xs font-semibold gap-1.5"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Mark Attended</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {guestQuery.trim().length < 2 && (
              <div className="text-center py-12 text-xs text-muted-foreground space-y-1">
                <Users className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p>Type at least 2 characters above to search the guest roster.</p>
                <p className="text-[11px]">Guest details are loaded on demand to protect privacy.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Undo Check-in Confirmation Modal */}
      {undoingTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-amber-500">
              <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                <RotateCcw className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-foreground">Undo Check-in?</h3>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Reset check-in status for <strong className="text-foreground">{undoingTicket.name}</strong> back to VALID? This allows the ticket to be scanned again.
            </p>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUndoingTicket(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleConfirmUndo}
                disabled={isPending}
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Confirm Undo"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

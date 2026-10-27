import { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateTicketQrSvg } from "@/features/tickets/qr";
import { evaluateAccentContrast } from "@/features/events/customization";
import { PrintTicketButton, TicketDateTime } from "@/components/tickets/ticket-display-client";
import {
  Calendar,
  MapPin,
  Video,
  Ticket as TicketIcon,
  User,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Digital Event Pass",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

interface TicketPageProps {
  params: Promise<{ code: string }>;
}

export default async function DigitalTicketPage({ params }: TicketPageProps) {
  const { code } = await params;
  const trimmedCode = code ? code.trim() : "";

  // Extract client IP and enforce sliding-window rate limit
  const reqHeaders = await headers();
  const clientIp = getClientIp(reqHeaders);
  const rateLimit = await checkRateLimit(`ticket-view:${clientIp}`, 60, 60_000);

  if (!rateLimit.success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Rate Limit Exceeded
          </h1>
          <p className="text-sm text-muted-foreground">
            Too many ticket lookup requests from this IP address. Please wait a moment before trying again.
          </p>
        </div>
      </div>
    );
  }

  // Look up ticket by unique code
  const ticket = trimmedCode
    ? await prisma.ticket.findUnique({
        where: { code: trimmedCode },
        include: {
          event: {
            select: {
              id: true,
              name: true,
              status: true,
              mode: true,
              startsAt: true,
              endsAt: true,
              venueName: true,
              address: true,
              meetingUrl: true,
              publicSlug: true,
              accentColor: true,
              themeMode: true,
              tagline: true,
              suspendedAt: true,
            },
          },
          ticketType: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
        },
      })
    : null;

  // Generic 404 security view if ticket not found (prevents ticket enumeration)
  if (!ticket || !ticket.event) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <TicketIcon className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Ticket Not Found
          </h1>
          <p className="text-sm text-muted-foreground">
            This ticket link is invalid or does not exist. If you recently registered, please check your confirmation email or use the ticket lookup tool.
          </p>
          <div className="pt-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/my-tickets">Find My Tickets</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { event, ticketType } = ticket;

  // Suspended event notice
  if (event.suspendedAt) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-destructive/30 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            This event is currently unavailable
          </h1>
          <p className="text-sm text-muted-foreground">
            This event has been temporarily suspended by platform administrators. Entry passes and QR codes are currently disabled.
          </p>
        </div>
      </div>
    );
  }
  const isEventCancelled = event.status === "CANCELLED";
  const isTicketCancelled = ticket.status === "CANCELLED";
  const isTicketUsed = ticket.status === "USED";
  const isTicketValid = ticket.status === "VALID";

  // Short ticket code (first 8 chars uppercase)
  const shortTicketNumber = ticket.code.slice(0, 8).toUpperCase();

  // Generate server-side SVG QR code containing ONLY the ticket code
  const qrSvg = isTicketCancelled
    ? null
    : await generateTicketQrSvg(ticket.code, { margin: 2, width: 220 });

  // Customization styling tokens
  const accentColor = event.accentColor || "#4F46E5";
  const contrast = evaluateAccentContrast(accentColor);
  const themeModeClass =
    event.themeMode === "DARK"
      ? "dark"
      : event.themeMode === "LIGHT"
      ? "light"
      : "";

  return (
    <div
      className={`min-h-screen bg-muted/30 py-8 px-4 sm:px-6 flex flex-col items-center justify-center ${themeModeClass}`}
      style={
        {
          "--event-accent": accentColor,
          "--event-accent-foreground": contrast.recommendedTextColor,
        } as React.CSSProperties
      }
    >
      {/* Event Cancelled Banner */}
      {isEventCancelled && (
        <div className="w-full max-w-lg mb-4 p-4 rounded-xl bg-destructive/15 border-2 border-destructive/30 text-destructive flex items-start gap-3 shadow-sm print:border print:border-black">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-bold text-sm">This event has been cancelled</h2>
            <p className="text-xs opacity-90 mt-0.5">
              The organizer has cancelled this event. All tickets and scheduled sessions are no longer active.
            </p>
          </div>
        </div>
      )}

      {/* Ticket Container */}
      <div className="w-full max-w-lg bg-card text-card-foreground border border-border rounded-2xl shadow-xl overflow-hidden print:shadow-none print:border print:border-black print:max-w-full">
        {/* Header Strip with Accent Branding */}
        <div
          className="p-6 sm:p-8 text-center relative overflow-hidden"
          style={{
            backgroundColor: "var(--event-accent)",
            color: "var(--event-accent-foreground)",
          }}
        >
          <div className="relative z-10 space-y-1.5">
            <span className="inline-block text-xs font-semibold tracking-wider uppercase opacity-90">
              Official Digital Admission Pass
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              {event.name}
            </h1>
            {event.tagline && (
              <p className="text-xs sm:text-sm opacity-90 max-w-md mx-auto line-clamp-2">
                {event.tagline}
              </p>
            )}
          </div>
        </div>

        {/* Ticket Status Bar */}
        <div className="px-6 py-3 border-b border-border bg-muted/40 flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground font-medium">Ticket #</span>
            <code className="font-mono font-bold tracking-wider text-foreground">
              {shortTicketNumber}
            </code>
          </div>

          <div>
            {isTicketValid && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Valid Pass</span>
              </span>
            )}
            {isTicketUsed && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Checked In</span>
              </span>
            )}
            {isTicketCancelled && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-destructive/15 text-destructive border border-destructive/30">
                <XCircle className="h-3.5 w-3.5" />
                <span>Cancelled</span>
              </span>
            )}
          </div>
        </div>

        {/* Checked In Banner */}
        {isTicketUsed && (
          <div className="bg-blue-500/10 border-b border-blue-500/20 px-6 py-2.5 text-center text-xs text-blue-600 dark:text-blue-400 font-semibold flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            <span>Checked In — Welcome to the event!</span>
          </div>
        )}

        {/* Cancelled Notice */}
        {isTicketCancelled && (
          <div className="bg-destructive/10 border-b border-destructive/20 p-4 text-center space-y-1">
            <p className="text-sm font-bold text-destructive flex items-center justify-center gap-1.5">
              <XCircle className="h-4 w-4" />
              <span>This ticket was cancelled</span>
            </p>
            <p className="text-xs text-muted-foreground">
              This pass is no longer valid for entry or meeting access.
            </p>
          </div>
        )}

        {/* QR Code Section */}
        {!isTicketCancelled && qrSvg && (
          <div className="p-6 text-center border-b border-dashed border-border flex flex-col items-center justify-center space-y-3 bg-muted/10">
            <div
              className="p-3 bg-white rounded-xl shadow-xs border border-border inline-block print:border-none"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <p className="text-xs text-muted-foreground">
              Scan this QR code at the entrance for quick entry verification
            </p>
          </div>
        )}

        {/* Ticket & Event Information */}
        <div className="p-6 space-y-4 text-sm divide-y divide-border/60">
          {/* Holder and Ticket Type */}
          <div className="grid grid-cols-2 gap-4 pb-4">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                <User className="h-3.5 w-3.5" />
                <span>Ticket Holder</span>
              </span>
              <p className="font-semibold text-foreground text-base">
                {ticket.holderName}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                <TicketIcon className="h-3.5 w-3.5" />
                <span>Ticket Type</span>
              </span>
              <p className="font-semibold text-foreground text-base">
                {ticketType.name}
              </p>
            </div>
          </div>

          {/* Date & Time */}
          <div className="pt-4 space-y-1.5">
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Date & Time</span>
            </span>
            <TicketDateTime
              startsAt={event.startsAt ? event.startsAt.toISOString() : null}
              endsAt={event.endsAt ? event.endsAt.toISOString() : null}
              eventTimezoneLabel={
                event.startsAt
                  ? new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
                      .formatToParts(event.startsAt)
                      .find((p) => p.type === "timeZoneName")?.value || "IST"
                  : "IST"
              }
            />
          </div>

          {/* Venue (for In-Person and Hybrid) */}
          {(event.mode === "IN_PERSON" || event.mode === "HYBRID") && (
            <div className="pt-4 space-y-1.5">
              <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                <span>Location</span>
              </span>
              <p className="font-medium text-foreground">{event.venueName || "Venue"}</p>
              {event.address && (
                <p className="text-xs text-muted-foreground">{event.address}</p>
              )}
            </div>
          )}

          {/* Online Meeting Link (for Online and Hybrid ticket holders only) */}
          {(event.mode === "ONLINE" || event.mode === "HYBRID") && event.meetingUrl && !isTicketCancelled && (
            <div className="pt-4 space-y-2">
              <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                <Video className="h-3.5 w-3.5 text-primary" />
                <span>Online Meeting Access (Ticket Holders Only)</span>
              </span>
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                <p className="text-xs text-muted-foreground">
                  Use the verified link below to join your session:
                </p>
                <a
                  href={event.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline break-all"
                >
                  <span>{event.meetingUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions (hidden in print) */}
        <div className="p-6 bg-muted/30 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
          <PrintTicketButton />

          {event.publicSlug && (
            <Button asChild variant="ghost" size="sm" className="text-xs gap-1">
              <Link href={`/e/${event.publicSlug}`}>
                <span>Event Information</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Print CSS rules embedded for browser Print / Save as PDF */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              body {
                background: #ffffff !important;
                color: #000000 !important;
              }
              header, nav, footer, .print\\:hidden {
                display: none !important;
              }
              @page {
                size: portrait;
                margin: 1.5cm;
              }
            }
          `,
        }}
      />
    </div>
  );
}

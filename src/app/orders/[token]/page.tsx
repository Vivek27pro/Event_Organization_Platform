import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashOrderToken, formatTicketPrice } from "@/features/tickets/validation";
import { evaluateAccentContrast } from "@/features/events/customization";
import { OrderTicketsList } from "@/components/tickets/order-tickets-list";
import {
  CheckCircle2,
  Calendar,
  MapPin,
  Video,
  Ticket,
  User,
  ExternalLink,
  QrCode,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface OrderConfirmationPageProps {
  params: Promise<{ token: string }>;
}

function checkEventStarted(startsAt: Date | string | null | undefined): boolean {
  if (!startsAt) return false;
  return new Date(startsAt).getTime() <= Date.now();
}

export default async function OrderConfirmationPage({
  params,
}: OrderConfirmationPageProps) {
  const { token } = await params;

  if (!token || token.trim().length < 16) {
    notFound();
  }

  // Hash the incoming URL token with SHA-256 to look up order
  const tokenHash = hashOrderToken(token.trim());

  const order = await prisma.order.findUnique({
    where: { accessTokenHash: tokenHash },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          startsAt: true,
          endsAt: true,
          mode: true,
          venueName: true,
          address: true,
          meetingUrl: true,
          publicSlug: true,
          accentColor: true,
          themeMode: true,
          suspendedAt: true,
        },
      },
      orderItems: {
        include: {
          ticketType: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
        },
      },
      tickets: {
        include: {
          ticketType: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      _count: {
        select: {
          tickets: true,
        },
      },
    },
  });

  // Generic 404 security response if token hash does not match
  if (!order || !order.event) {
    notFound();
  }

  const { event } = order;

  const formattedStarts = event.startsAt
    ? new Date(event.startsAt).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
      })
    : "Date TBD";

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
      className={`min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 ${themeModeClass}`}
      style={
        {
          "--event-accent": accentColor,
          "--event-accent-foreground": contrast.recommendedTextColor,
        } as React.CSSProperties
      }
    >
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Success Header Banner */}
        <div className="text-center space-y-3 pb-2">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Registration Confirmed!
            </h1>
            <p className="text-sm text-muted-foreground">
              Thank you, <strong className="text-foreground">{order.buyerName}</strong>. Your tickets are secured.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 px-3 py-1 rounded-full border border-border">
            <span>Order ID:</span>
            <code className="font-mono text-foreground font-semibold">{order.id}</code>
          </div>
        </div>

        {/* Event Suspension Notice OR Tickets & Passes Card */}
        {event.suspendedAt ? (
          <Card className="border-destructive/30 bg-destructive/5 text-center p-8 shadow-sm">
            <CardHeader className="pb-3">
              <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-2">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold text-foreground">
                This event is currently unavailable
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground max-w-md mx-auto pt-1">
                Access to digital tickets, entry QR codes, and virtual meeting links has been temporarily suspended by platform administrators. Please contact support or the event organizer.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs shadow-sm">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-base flex items-center gap-2">
                <QrCode className="h-4 w-4 text-primary" />
                <span>Your Digital Tickets & Passes</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Access individual passes with entry QR codes below. You can update the holder name until the event starts.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <OrderTicketsList
                orderToken={token.trim()}
                tickets={order.tickets}
                isEventStarted={checkEventStarted(event.startsAt)}
              />
            </CardContent>
          </Card>
        )}

        {/* Event Details Card */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-3 border-b border-border/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg font-bold text-foreground">
                  {event.name}
                </CardTitle>
                <CardDescription className="text-xs">
                  Event registration details
                </CardDescription>
              </div>
              {event.publicSlug && (
                <Button variant="ghost" size="sm" asChild className="gap-1 text-xs">
                  <Link href={`/e/${event.publicSlug}`}>
                    <span>Event Page</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-xs sm:text-sm">
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-foreground">Date & Time</span>
                <p className="text-muted-foreground">{formattedStarts}</p>
              </div>
            </div>

            {/* Venue (for In-Person or Hybrid) */}
            {(event.mode === "IN_PERSON" || event.mode === "HYBRID") && (
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground">Location</span>
                  <p className="text-muted-foreground">
                    {event.venueName || "Venue"}
                  </p>
                  {event.address && (
                    <p className="text-muted-foreground/80">{event.address}</p>
                  )}
                </div>
              </div>
            )}

            {/* Meeting link (rendered ONLY on order confirmation for ONLINE or HYBRID) */}
            {(event.mode === "ONLINE" || event.mode === "HYBRID") && event.meetingUrl && (
              <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                <Video className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-semibold text-foreground">Online Meeting Link</span>
                  <p className="text-xs text-muted-foreground">
                    Access your virtual session using the verified link below:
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

            <div className="flex items-start gap-3 pt-2 border-t border-border/60">
              <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-foreground">Registered To</span>
                <p className="text-muted-foreground">
                  {order.buyerName} ({order.buyerEmail})
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tickets Summary Card */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-base flex items-center gap-2">
              <Ticket className="h-4 w-4 text-primary" />
              <span>Order Summary</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="divide-y divide-border/60">
              {order.orderItems.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between text-xs sm:text-sm"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      {item.ticketType?.name || "Admission Pass"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Quantity: <strong>{item.quantity}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-foreground">
                      {formatTicketPrice(item.unitPricePaise * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-border flex items-center justify-between text-sm font-bold">
              <span>Total Amount</span>
              <span className="text-primary">{formatTicketPrice(order.totalPaise)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Action Link */}
        <div className="text-center pt-2">
          {event.publicSlug && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/e/${event.publicSlug}`}>
                Back to Event Details
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashOrderToken, formatTicketPrice } from "@/features/tickets/validation";
import {
  CheckCircle2,
  Calendar,
  MapPin,
  Video,
  Ticket,
  User,
  ExternalLink,
  QrCode,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface OrderConfirmationPageProps {
  params: Promise<{ token: string }>;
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

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6">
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
              <span>Tickets Summary</span>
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
              <span>Total Paid</span>
              <span className="text-primary">{formatTicketPrice(order.totalPaise)}</span>
            </div>

            {/* Note about QR codes arriving in future Phase 6C */}
            <div className="p-3 rounded-lg bg-muted/60 border border-border text-xs text-muted-foreground flex items-start gap-2.5">
              <QrCode className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Digital Ticket QR Passes</p>
                <p>
                  Digital QR codes and mobile entry passes will be available in an upcoming platform update (Phase 6C).
                  Your registration is confirmed and saved under your email.
                </p>
              </div>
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

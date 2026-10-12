import crypto from "crypto";
import { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatTicketPrice } from "@/features/tickets/validation";
import {
  Ticket,
  Calendar,
  MapPin,
  Video,
  ExternalLink,
  QrCode,
  ShieldCheck,
  XCircle,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Your Event Tickets",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

interface MyTicketsTokenPageProps {
  params: Promise<{ token: string }>;
}

async function getValidLookupRecord(rawToken: string) {
  const cleanToken = rawToken ? rawToken.trim() : "";
  if (!cleanToken) return null;

  const tokenHash = crypto.createHash("sha256").update(cleanToken).digest("hex");
  const lookupRecord = await prisma.ticketLookupToken.findUnique({
    where: { tokenHash },
  });

  if (!lookupRecord) return null;

  if (new Date(lookupRecord.expiresAt).getTime() <= Date.now()) {
    return null;
  }

  return lookupRecord;
}

export default async function MyTicketsTokenPage({ params }: MyTicketsTokenPageProps) {
  const { token } = await params;
  const lookupRecord = await getValidLookupRecord(token);

  // Generic invalid / expired security state
  if (!lookupRecord) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/20">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Invalid or Expired Link
          </h1>
          <p className="text-sm text-muted-foreground">
            This ticket lookup link is invalid or has expired. For your security, ticket lookup links are valid for 30 minutes only.
          </p>
          <div className="pt-2">
            <Button asChild>
              <Link href="/my-tickets">Request a New Link</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Valid token — load orders and tickets for this email
  const orders = await prisma.order.findMany({
    where: {
      buyerEmail: { equals: lookupRecord.emailNormalized, mode: "insensitive" },
    },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          startsAt: true,
          endsAt: true,
          mode: true,
          venueName: true,
          publicSlug: true,
        },
      },
      orderItems: {
        include: {
          ticketType: true,
        },
      },
      tickets: {
        include: {
          ticketType: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="min-h-screen bg-muted/20 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2 pb-2">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
            <Ticket className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Your Event Tickets
          </h1>
          <p className="text-sm text-muted-foreground">
            Tickets registered under{" "}
            <span className="font-semibold text-foreground">{lookupRecord.emailNormalized}</span>
          </p>
          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 px-3 py-1 rounded-full border border-border">
            <span>Link active until:</span>
            <span className="font-semibold text-foreground">
              {new Date(lookupRecord.expiresAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        </div>

        {orders.length === 0 ? (
          <Card className="border-border/80 bg-card/60">
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                No orders or tickets found for this email address.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/my-tickets">Try another email</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => {
              const { event } = order;
              const formattedDate = event.startsAt
                ? new Date(event.startsAt).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "Date TBD";

              return (
                <Card key={order.id} className="border-border/80 bg-card/60 overflow-hidden shadow-xs">
                  {/* Event Header */}
                  <CardHeader className="bg-muted/30 pb-4 border-b border-border/60">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                            {event.name}
                          </CardTitle>
                          {event.status === "CANCELLED" && (
                            <Badge variant="destructive" className="text-xs">
                              Cancelled
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-primary" />
                            <span>{formattedDate}</span>
                          </span>
                          {(event.mode === "IN_PERSON" || event.mode === "HYBRID") && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-primary" />
                              <span>{event.venueName || "Venue"}</span>
                            </span>
                          )}
                          {(event.mode === "ONLINE" || event.mode === "HYBRID") && (
                            <span className="flex items-center gap-1 text-primary">
                              <Video className="h-3.5 w-3.5" />
                              <span>Virtual Access</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {event.publicSlug && (
                        <Button asChild variant="ghost" size="sm" className="text-xs gap-1 self-start sm:self-auto">
                          <Link href={`/e/${event.publicSlug}`} target="_blank">
                            <span>Event Details</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardHeader>

                  {/* Tickets */}
                  <CardContent className="p-4 sm:p-6 space-y-4">
                    <div className="divide-y divide-border/60">
                      {order.tickets.map((ticket, idx) => (
                        <div
                          key={ticket.id}
                          className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">
                                #{idx + 1} {ticket.ticketType.name}
                              </span>
                              {ticket.status === "VALID" && (
                                <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[11px] py-0">
                                  Valid
                                </Badge>
                              )}
                              {ticket.status === "USED" && (
                                <Badge variant="outline" className="text-blue-600 dark:text-blue-400 border-blue-500/30 text-[11px] py-0">
                                  <ShieldCheck className="h-3 w-3 mr-1" />
                                  Checked In
                                </Badge>
                              )}
                              {ticket.status === "CANCELLED" && (
                                <Badge variant="outline" className="text-destructive border-destructive/30 text-[11px] py-0">
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Cancelled
                                </Badge>
                              )}
                            </div>
                            <p className="text-muted-foreground text-xs">
                              Holder: <strong className="text-foreground">{ticket.holderName}</strong> • Pass #{ticket.code.slice(0, 8).toUpperCase()}
                            </p>
                          </div>

                          <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
                            <Link href={`/t/${ticket.code}`} target="_blank">
                              <QrCode className="h-3.5 w-3.5 text-primary" />
                              <span>View Digital Ticket</span>
                              <ExternalLink className="h-3 w-3 text-muted-foreground" />
                            </Link>
                          </Button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                      <span>Order #{order.id.slice(0, 10)}</span>
                      <span>Total: {formatTicketPrice(order.totalPaise)}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <div className="text-center pt-2">
          <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1">
            <Link href="/my-tickets">
              <span>Look up another email</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

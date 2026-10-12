import Link from "next/link";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { formatTicketPrice } from "@/features/tickets/validation";
import {
  Ticket,
  Calendar,
  MapPin,
  Video,
  ShieldAlert,
  ExternalLink,
  QrCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function DashboardMyTicketsPage() {
  const sessionUser = await requireUser();

  // Fresh read of user from DB to check verified status
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      email: true,
      emailVerifiedAt: true,
    },
  });

  // If user does not exist or email is NOT verified, show verification gate (strictly NO ticket data revealed)
  if (!dbUser || !dbUser.emailVerifiedAt) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-background">
        <DashboardSidebar activeTab="my-tickets" />
        <main className="flex-1 p-6 md:p-8 max-w-5xl">
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                My Tickets & Passes
              </h1>
              <p className="text-sm text-muted-foreground">
                Access your registered event admission passes and order history.
              </p>
            </div>

            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="p-8 text-center space-y-4 max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/20">
                  <ShieldAlert className="h-7 w-7" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-foreground">
                    Email Verification Required
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    To protect attendee privacy and secure ticket access, you must verify your email address (
                    <strong className="text-foreground">{dbUser?.email}</strong>) before viewing your tickets.
                  </p>
                </div>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button asChild>
                    <Link href="/profile">Go to Profile & Verify Email</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Back to Dashboard</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  // Look up orders matching user email case-insensitively
  const orders = await prisma.order.findMany({
    where: {
      buyerEmail: { equals: dbUser.email, mode: "insensitive" },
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
          accentColor: true,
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
    <div className="flex flex-col md:flex-row min-h-screen bg-background">
      <DashboardSidebar activeTab="my-tickets" />
      <main className="flex-1 p-6 md:p-8 max-w-5xl">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <Ticket className="h-6 w-6 text-primary" />
                <span>My Tickets & Passes</span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Registered events and digital entry passes associated with{" "}
                <span className="font-semibold text-foreground">{dbUser.email}</span>.
              </p>
            </div>

            <Button asChild variant="outline" size="sm">
              <Link href="/my-tickets">Find by Email Link</Link>
            </Button>
          </div>

          {orders.length === 0 ? (
            <Card className="border-border/80 bg-card/60">
              <CardContent className="p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                  <Ticket className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-foreground">
                    No tickets found
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    You haven’t registered for any events with this email yet. Once you claim tickets for an event, they will appear here.
                  </p>
                </div>
                <div className="pt-2">
                  <Button asChild>
                    <Link href="/dashboard/events">Browse Events</Link>
                  </Button>
                </div>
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
                            <CardTitle className="text-lg font-bold text-foreground">
                              {event.name}
                            </CardTitle>
                            {event.status === "CANCELLED" && (
                              <Badge variant="destructive" className="text-xs">
                                Event Cancelled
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

                        <div className="flex items-center gap-2 self-start sm:self-auto">
                          {event.publicSlug && (
                            <Button asChild variant="ghost" size="sm" className="text-xs gap-1">
                              <Link href={`/e/${event.publicSlug}`} target="_blank">
                                <span>Event Page</span>
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>

                    {/* Tickets list */}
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
                                <span>View QR Pass</span>
                                <ExternalLink className="h-3 w-3 text-muted-foreground" />
                              </Link>
                            </Button>
                          </div>
                        ))}
                      </div>

                      <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                        <span>Order placed: {new Date(order.createdAt).toLocaleDateString()}</span>
                        <span>Total: {formatTicketPrice(order.totalPaise)}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

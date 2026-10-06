import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventActionButtons } from "@/components/events/event-action-buttons";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import {
  Calendar,
  MapPin,
  Globe,
  Users,
  IndianRupee,
  ArrowLeft,
  Edit3,
  Layers,
} from "lucide-react";

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      category: true,
      members: {
        include: {
          user: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  // Security: only creator/owner can view
  const isOwner =
    event.ownerId === sessionUser.id ||
    event.members.some((m) => m.userId === sessionUser.id && m.role === "OWNER");

  if (!isOwner) {
    return (
      <div className="min-h-screen bg-background flex flex-col md:flex-row">
        <DashboardSidebar activeTab="events" />
        <main className="flex-1 p-8 flex items-center justify-center">
          <Card className="max-w-md text-center p-6">
            <CardTitle className="text-destructive">Access Restricted</CardTitle>
            <CardDescription className="mt-2">
              You do not have permission to view this event.
            </CardDescription>
            <Button asChild className="mt-4">
              <Link href="/dashboard/events">Back to My Events</Link>
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "PUBLISHED":
        return <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Published</Badge>;
      case "DRAFT":
        return <Badge variant="secondary">Draft</Badge>;
      case "CANCELLED":
        return <Badge variant="destructive">Cancelled</Badge>;
      case "COMPLETED":
        return <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400">Completed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="events" />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/events" className="text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4 mr-1" />
                All Events
              </Link>
            </Button>
            <span className="text-muted-foreground">/</span>
            <h1 className="text-sm font-semibold truncate max-w-xs sm:max-w-sm">{event.name}</h1>
          </div>

          <div className="flex items-center gap-2">
            <EventActionButtons
              eventId={event.id}
              eventName={event.name}
              status={event.status}
            />
          </div>
        </header>

        {/* Content Container */}
        <div className="p-6 md:p-8 max-w-5xl space-y-6">
          {/* Hero Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 md:p-8 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {getStatusBadge(event.status)}
                  <Badge variant="outline">{event.category.name}</Badge>
                  <Badge variant="secondary">{event.mode}</Badge>
                  <Badge variant="outline">{event.visibility}</Badge>
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                  {event.name}
                </h1>

                {event.description && (
                  <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                    {event.description}
                  </p>
                )}
              </div>

              {event.status !== "CANCELLED" && (
                <Button asChild>
                  <Link href={`/dashboard/events/${event.id}/edit`}>
                    <Edit3 className="h-4 w-4 mr-2" />
                    Edit Event
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Schedule & Location */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  <span>Date & Schedule</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground block font-medium">Starts At (UTC)</span>
                  <span className="font-semibold text-foreground">
                    {event.startsAt
                      ? new Date(event.startsAt).toUTCString()
                      : "Not scheduled yet"}
                  </span>
                </div>

                {event.endsAt && (
                  <div>
                    <span className="text-xs text-muted-foreground block font-medium">Ends At (UTC)</span>
                    <span className="font-semibold text-foreground">
                      {new Date(event.endsAt).toUTCString()}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground block font-medium">Venue / Platform</span>
                  {event.mode === "ONLINE" ? (
                    <div className="flex items-center gap-1.5 text-primary mt-1">
                      <Globe className="h-4 w-4 shrink-0" />
                      {event.meetingUrl ? (
                        <a
                          href={event.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline truncate"
                        >
                          {event.meetingUrl}
                        </a>
                      ) : (
                        <span>Meeting link required</span>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1 mt-1">
                      <p className="font-medium text-foreground">{event.venueName || "Venue not set"}</p>
                      {event.address && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>{event.address}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Audience & Attendance */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <span>Audience & Privacy</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Expected Attendees</span>
                  <span className="font-semibold">{event.expectedAttendees ?? "Not specified"}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Max Capacity</span>
                  <span className="font-semibold">{event.maxCapacity ?? "Unlimited"}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Target Age Group</span>
                  <span className="font-semibold">{event.ageGroup || "All ages"}</span>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">Visibility</span>
                  <Badge variant="outline">{event.visibility}</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Budget & Ticketing */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-primary" />
                  <span>Budget & Payment</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground block font-medium">Estimated Budget</span>
                  <span className="text-xl font-bold text-foreground">
                    {event.totalBudgetPaise != null
                      ? `₹ ${(event.totalBudgetPaise / 100).toLocaleString("en-IN")}`
                      : "Not set"}
                  </span>
                  <span className="text-[11px] text-muted-foreground block mt-0.5">
                    {event.totalBudgetPaise != null ? `(${event.totalBudgetPaise} paise)` : ""}
                  </span>
                </div>

                <div className="pt-2 border-t border-border flex justify-between items-center">
                  <span className="text-xs text-muted-foreground">Admission Type</span>
                  <Badge variant={event.paymentType === "FREE" ? "secondary" : "default"}>
                    {event.paymentType}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Requirements Note */}
          {event.requirementsText && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Event Requirements Brief</CardTitle>
                <CardDescription>
                  Notes for suppliers, equipment, and co-organizers (AI co-pilot analysis in Phase 8)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground/90 whitespace-pre-wrap bg-muted/40 p-4 rounded-xl border border-border">
                  {event.requirementsText}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Phase 3 Placeholder Notice */}
          <div className="rounded-xl border border-dashed p-4 text-xs text-muted-foreground flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <span>Full Event Control Center (Milestones, Task Breakdown, Run-of-Show) arrives in Phase 3.</span>
            </div>
            <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
              <Link href="/dashboard/events">Back to Events List</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

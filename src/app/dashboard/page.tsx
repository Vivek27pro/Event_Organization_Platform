import Link from "next/link";
import { requireUser, can, getUserEventRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { DashboardTaskItem } from "@/components/dashboard/dashboard-task-item";
import { getEventAttentionItems } from "@/features/events/attention";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Calendar,
  CalendarCheck2,
  Ticket,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  ArrowRight,
  Plus,
  Bell,
  ListTodo,
  FileEdit,
  Store,
} from "lucide-react";

export default async function DashboardPage() {
  const sessionUser = await requireUser();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      globalRole: true,
      intendedUse: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  const now = new Date();

  // 1. Total event memberships count (to detect if user has 0 events for personalized empty state)
  const totalUserEventsCount = await prisma.eventMember.count({
    where: { userId: sessionUser.id },
  });

  // 2. Upcoming events: next 5 non-cancelled events user is a member of (ordered by startsAt asc)
  const upcomingEvents = await prisma.event.findMany({
    where: {
      members: { some: { userId: sessionUser.id } },
      status: { not: "CANCELLED" },
      OR: [
        { startsAt: { gte: now } },
        { endsAt: { gte: now } },
        { startsAt: null },
      ],
    },
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
    take: 5,
    select: {
      id: true,
      name: true,
      status: true,
      startsAt: true,
      endsAt: true,
      maxCapacity: true,
      ownerId: true,
      members: {
        where: { userId: sessionUser.id },
        select: { userId: true, role: true },
      },
      _count: {
        select: {
          guests: true,
          tickets: true,
        },
      },
    },
  });

  // 3. My Tasks: assigned to current user, not completed, overdue first, up to 10
  const userTasks = await prisma.task.findMany({
    where: {
      assigneeId: sessionUser.id,
      status: { not: "COMPLETED" },
    },
    orderBy: [
      { deadline: "asc" },
      { createdAt: "desc" },
    ],
    take: 15, // Take slightly more to sort overdue first in memory then cap at 10
    select: {
      id: true,
      title: true,
      status: true,
      deadline: true,
      priority: true,
      eventId: true,
      assigneeId: true,
      event: {
        select: {
          id: true,
          name: true,
          ownerId: true,
          members: {
            where: { userId: sessionUser.id },
            select: { userId: true, role: true },
          },
        },
      },
    },
  });

  // Sort overdue tasks first, then take 10
  const sortedTasks = [...userTasks]
    .sort((a, b) => {
      const aOverdue = a.deadline && new Date(a.deadline).getTime() < now.getTime() ? 1 : 0;
      const bOverdue = b.deadline && new Date(b.deadline).getTime() < now.getTime() ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;
      if (a.deadline && b.deadline) {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      }
      return 0;
    })
    .slice(0, 10);

  // 4. Needs Attention: at most 3 nearest upcoming events, capped at 5 items total
  // Single batch query with limits on relation sub-counts (Hard-capped work)
  const nearestUpcomingForAttention = upcomingEvents.slice(0, 3);
  const attentionEventIds = nearestUpcomingForAttention.map((e) => e.id);

  let aggregatedAttentionItems: Array<{
    id: string;
    eventId: string;
    eventName: string;
    title: string;
    message: string;
    severity: "critical" | "warning" | "info";
    href?: string;
  }> = [];

  if (attentionEventIds.length > 0) {
    const eventsWithAttentionData = await prisma.event.findMany({
      where: { id: { in: attentionEventIds } },
      select: {
        id: true,
        name: true,
        status: true,
        startsAt: true,
        endsAt: true,
        venueName: true,
        meetingUrl: true,
        description: true,
        maxCapacity: true,
        totalBudgetPaise: true,
        paymentType: true,
        bannerUrl: true,
        ownerId: true,
        members: {
          select: { userId: true, role: true },
        },
        tasks: {
          select: { id: true, status: true, deadline: true },
        },
        scheduleItems: {
          select: { id: true },
        },
        guests: {
          select: { id: true, status: true },
        },
        vendors: {
          select: {
            id: true,
            status: true,
            costPaise: true,
            paidPaise: true,
            paymentDueDate: true,
            budgetCategory: true,
          },
        },
        budgetPlans: {
          select: { category: true, plannedPaise: true },
        },
        expenses: {
          select: { category: true, amountPaise: true },
        },
        forms: {
          select: {
            id: true,
            status: true,
            maxResponses: true,
            _count: { select: { responses: true } },
          },
        },
        documents: {
          select: { id: true, vendorId: true, sizeBytes: true },
        },
        ticketTypes: {
          select: {
            id: true,
            name: true,
            pricePaise: true,
            quantityTotal: true,
            isActive: true,
            saleStartsAt: true,
            saleEndsAt: true,
            _count: { select: { tickets: true } },
          },
        },
      },
    });

    for (const ev of eventsWithAttentionData) {
      const userRole = getUserEventRole(sessionUser.id, ev) || undefined;
      const rawItems = getEventAttentionItems({
        event: {
          id: ev.id,
          status: ev.status,
          startsAt: ev.startsAt,
          endsAt: ev.endsAt,
          venueName: ev.venueName,
          meetingUrl: ev.meetingUrl,
          description: ev.description,
          maxCapacity: ev.maxCapacity,
          totalBudgetPaise: ev.totalBudgetPaise,
          paymentType: ev.paymentType,
          bannerUrl: ev.bannerUrl,
        },
        tasks: ev.tasks,
        scheduleItems: ev.scheduleItems,
        guests: ev.guests,
        vendors: ev.vendors,
        budgetPlans: ev.budgetPlans,
        expenses: ev.expenses,
        forms: ev.forms.map((f) => ({
          id: f.id,
          status: f.status,
          maxResponses: f.maxResponses,
          responseCount: f._count.responses,
        })),
        documents: ev.documents,
        ticketTypes: ev.ticketTypes.map((t) => ({
          id: t.id,
          name: t.name,
          pricePaise: t.pricePaise,
          quantityTotal: t.quantityTotal,
          soldCount: t._count.tickets,
          isActive: t.isActive,
          saleStartsAt: t.saleStartsAt,
          saleEndsAt: t.saleEndsAt,
        })),
        userRole,
        now,
      });

      for (const item of rawItems) {
        aggregatedAttentionItems.push({
          ...item,
          eventId: ev.id,
          eventName: ev.name,
          href: item.href || `/dashboard/events/${ev.id}`,
        });
      }
    }

    // Hard-cap at 5 items total
    aggregatedAttentionItems = aggregatedAttentionItems.slice(0, 5);
  }

  // 5. Draft events owned by the user
  const draftEvents = await prisma.event.findMany({
    where: {
      status: "DRAFT",
      ownerId: sessionUser.id,
    },
    orderBy: { updatedAt: "desc" },
    take: 5,
    select: {
      id: true,
      name: true,
      updatedAt: true,
    },
  });

  // 6. Latest Notifications: 5 newest
  const latestNotifications = await prisma.notification.findMany({
    where: { userId: sessionUser.id },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      title: true,
      body: true,
      readAt: true,
      linkPath: true,
      createdAt: true,
    },
  });

  // Days left calculation helper
  const getDaysLeftText = (startsAt: Date | null) => {
    if (!startsAt) return "Date TBD";
    const diffMs = new Date(startsAt).getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return "Ongoing / Past";
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    return `In ${diffDays} days`;
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="dashboard" />

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 flex flex-col min-w-0" tabIndex={-1}>
        {/* Top Header */}
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-foreground">Home</h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="default" size="sm" asChild className="min-h-[44px] sm:min-h-[36px]">
              <Link href="/dashboard/events/new">
                <Plus className="h-4 w-4 mr-1.5" />
                Create Event
              </Link>
            </Button>
          </div>
        </header>

        {/* Dashboard Shell Content */}
        <div className="p-6 md:p-8 space-y-8 max-w-6xl w-full">
          {/* Greeting Banner & Quick Actions */}
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 md:p-8">
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-primary font-semibold text-xs tracking-wide uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Dashboard Home</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                  Welcome back, {user?.name || "Organizer"}!
                </h2>
                <p className="text-muted-foreground text-sm max-w-xl">
                  Overview of your active events, team task assignments, and items requiring immediate attention.
                </p>
              </div>

              {/* Quick Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button variant="default" size="sm" asChild className="min-h-[44px] sm:min-h-[36px]">
                  <Link href="/dashboard/events/new">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Create Event
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="min-h-[44px] sm:min-h-[36px]">
                  <Link href="/dashboard/events">
                    <CalendarCheck2 className="h-4 w-4 mr-1.5 text-primary" />
                    My Events
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="min-h-[44px] sm:min-h-[36px]">
                  <Link href="/dashboard/calendar">
                    <Calendar className="h-4 w-4 mr-1.5 text-primary" />
                    Calendar
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="min-h-[44px] sm:min-h-[36px]">
                  <Link href="/dashboard/my-tickets">
                    <Ticket className="h-4 w-4 mr-1.5 text-primary" />
                    My Tickets
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Personalised Empty State if user has 0 events */}
          {totalUserEventsCount === 0 && (
            <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
              <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
                {user?.intendedUse === "ATTEND" ? (
                  <>
                    <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                      <Ticket className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-foreground">Looking for your tickets?</h3>
                      <p className="text-xs text-muted-foreground max-w-md">
                        Find and view passes for events you have registered for or purchased tickets to.
                      </p>
                    </div>
                    <Button asChild className="min-h-[44px]">
                      <Link href="/dashboard/my-tickets">
                        <Ticket className="h-4 w-4 mr-2" />
                        Find your tickets
                      </Link>
                    </Button>
                  </>
                ) : user?.intendedUse === "PROVIDE_SERVICES" ? (
                  <>
                    <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                      <Store className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-foreground">Vendor Services</h3>
                      <p className="text-xs text-muted-foreground max-w-md">
                        The vendor self-service portal is currently under active development. In the meantime, event organizers can add you directly to their workspace to assign tasks, contracts, and invoices.
                      </p>
                    </div>
                    <Button variant="outline" asChild className="min-h-[44px]">
                      <Link href="/dashboard/events">
                        <CalendarCheck2 className="h-4 w-4 mr-2" />
                        View Invited Events
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-foreground">Create your first event</h3>
                      <p className="text-xs text-muted-foreground max-w-md">
                        Launch a conference, wedding, party, or community meetup in minutes with full ticketing, tasks, and scheduling tools.
                      </p>
                    </div>
                    <Button asChild className="min-h-[44px]">
                      <Link href="/dashboard/events/new">
                        <Plus className="h-4 w-4 mr-2" />
                        Create your first event
                      </Link>
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Section Grid: Upcoming Events & Needs Attention */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Upcoming Events */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CalendarCheck2 className="h-5 w-5 text-primary" />
                    <span>Upcoming Events</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Next 5 scheduled events you are collaborating on.
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild className="text-xs min-h-[36px]">
                  <Link href="/dashboard/events">
                    All <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                {upcomingEvents.length === 0 ? (
                  <div className="h-48 flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                    <Calendar className="h-8 w-8 mb-2 opacity-30" />
                    <p className="text-xs font-semibold text-foreground">No upcoming events</p>
                    <p className="text-[11px] max-w-xs mt-0.5">
                      You have no upcoming scheduled events. Create one to get started.
                    </p>
                    <Button size="sm" variant="outline" asChild className="mt-3 text-xs">
                      <Link href="/dashboard/events/new">Create Event</Link>
                    </Button>
                  </div>
                ) : (
                  upcomingEvents.map((ev) => {
                    const daysLeft = getDaysLeftText(ev.startsAt);
                    // Check if user has permission to view guests or tickets
                    const canViewCapacity =
                      can(sessionUser, "guest:read", ev) || can(sessionUser, "ticket:read", ev);

                    const totalRegistered = ev._count.guests + ev._count.tickets;

                    return (
                      <Link
                        key={ev.id}
                        href={`/dashboard/events/${ev.id}`}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3.5 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-muted/20 transition-all gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-foreground hover:underline">
                              {ev.name}
                            </span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {ev.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>
                              {ev.startsAt ? new Date(ev.startsAt).toLocaleDateString() : "Date TBD"}
                            </span>
                            <span>•</span>
                            <span className="font-medium text-foreground">{daysLeft}</span>
                          </div>
                        </div>

                        {canViewCapacity && (
                          <div className="self-end sm:self-auto text-xs font-medium text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-md border border-border/60">
                            {ev.maxCapacity
                              ? `${totalRegistered} / ${ev.maxCapacity} capacity`
                              : `${totalRegistered} registered`}
                          </div>
                        )}
                      </Link>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* 2. Needs Attention (Attention Engine) */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    <span>Needs Attention</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Automated health checks for your 3 nearest upcoming events.
                  </CardDescription>
                </div>
                {aggregatedAttentionItems.length > 0 && (
                  <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-500">
                    {aggregatedAttentionItems.length} item{aggregatedAttentionItems.length > 1 ? "s" : ""}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                {aggregatedAttentionItems.length === 0 ? (
                  <div className="h-48 flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                    <CheckCircle2 className="h-8 w-8 mb-2 text-emerald-500 opacity-60" />
                    <p className="text-xs font-semibold text-foreground">All systems healthy</p>
                    <p className="text-[11px] max-w-xs mt-0.5">
                      No overdue tasks, unconfirmed vendors, or critical warnings detected across your upcoming events.
                    </p>
                  </div>
                ) : (
                  aggregatedAttentionItems.map((item) => (
                    <Link
                      key={`${item.eventId}-${item.id}`}
                      href={item.href || `/dashboard/events/${item.eventId}`}
                      className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-muted/20 transition-all"
                    >
                      <div className="mt-0.5 shrink-0">
                        {item.severity === "critical" ? (
                          <AlertCircle className="h-4 w-4 text-destructive" />
                        ) : item.severity === "warning" ? (
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                        ) : (
                          <Info className="h-4 w-4 text-primary" />
                        )}
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs text-foreground">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-medium">
                            ({item.eventName})
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {item.message}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Section: My Assigned Tasks */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ListTodo className="h-5 w-5 text-primary" />
                  <span>My Tasks</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Tasks assigned directly to you across all your events (up to 10, overdue first).
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {sortedTasks.length === 0 ? (
                <div className="h-36 flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                  <CheckCircle2 className="h-8 w-8 mb-2 text-emerald-500 opacity-50" />
                  <p className="text-xs font-semibold text-foreground">No pending tasks</p>
                  <p className="text-[11px] max-w-xs mt-0.5">
                    You have completed all your assigned tasks. Nice work!
                  </p>
                </div>
              ) : (
                sortedTasks.map((t) => {
                  const canChange = can(sessionUser, "task:status_change", {
                    ...t.event,
                    assigneeId: t.assigneeId,
                  });

                  return (
                    <DashboardTaskItem
                      key={t.id}
                      task={{
                        id: t.id,
                        title: t.title,
                        status: t.status,
                        deadline: t.deadline,
                        priority: t.priority,
                        eventId: t.eventId,
                        eventName: t.event.name,
                        isOverdue: Boolean(t.deadline && new Date(t.deadline).getTime() < now.getTime()),
                      }}
                      canChangeStatus={canChange}
                    />
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Section Grid: Draft Events & Latest Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Draft Events */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileEdit className="h-5 w-5 text-primary" />
                    <span>Draft Events</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Events you own that are pending setup and publication.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2.5">
                {draftEvents.length === 0 ? (
                  <div className="h-36 flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                    <FileEdit className="h-7 w-7 mb-2 opacity-30" />
                    <p className="text-xs font-medium">No unpublished drafts</p>
                    <p className="text-[11px] max-w-xs mt-0.5">
                      All your created events are published or completed.
                    </p>
                  </div>
                ) : (
                  draftEvents.map((draft) => (
                    <div
                      key={draft.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:border-primary/40 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{draft.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Last updated {new Date(draft.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" asChild className="h-8 text-xs min-h-[36px]">
                        <Link href={`/dashboard/events/${draft.id}`}>
                          Continue Setup
                          <ArrowRight className="h-3.5 w-3.5 ml-1" />
                        </Link>
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Latest Notifications */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bell className="h-5 w-5 text-primary" />
                    <span>Recent Notifications</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Your latest 5 platform alerts and updates.
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild className="text-xs min-h-[36px]">
                  <Link href="/dashboard/notifications">
                    All <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="flex-1 space-y-2.5">
                {latestNotifications.length === 0 ? (
                  <div className="h-36 flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                    <Bell className="h-7 w-7 mb-2 opacity-30" />
                    <p className="text-xs font-medium">No new notifications</p>
                    <p className="text-[11px] max-w-xs mt-0.5">
                      Activity updates and team alerts will appear here.
                    </p>
                  </div>
                ) : (
                  latestNotifications.map((notif) => (
                    <Link
                      key={notif.id}
                      href={notif.linkPath || "/dashboard/notifications"}
                      className={`block p-3 rounded-lg border transition-colors ${
                        Boolean(notif.readAt)
                          ? "border-border bg-card hover:bg-muted/30"
                          : "border-primary/30 bg-primary/5 hover:bg-primary/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {notif.title}
                        </span>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {new Date(notif.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {notif.body}
                      </p>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

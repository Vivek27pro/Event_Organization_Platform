import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  getDaysRemaining,
  calculateTaskStats,
  getEventAttentionItems,
} from "@/features/events/attention";
import { calculateGuestStats } from "@/features/guests/schemas";
import {
  calculateBudgetSummary,
  formatINR,
} from "@/features/vendors/schemas";
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  Users,
  Store,
  Wallet,
  FileText,
  Files,
  Ticket,
  Coins,
  QrCode,
  ArrowRight,
  ShieldAlert,
  Info,
  Check,
  MapPin,
  Video,
  CalendarDays,
  BarChart3,
  ClipboardCheck,
  Sparkles,
} from "lucide-react";
import { computeEventOccupancy } from "@/features/tickets/validation";
import { buildEventReadinessFacts } from "@/features/readiness/facts";
import { evaluateReadiness, getReadinessScoreLabel } from "@/features/readiness/catalog";
import { getSmartNudges } from "@/features/nudges/rules";
import { SmartNudgesCard } from "@/components/nudges/smart-nudges-card";
import { SmartNudge } from "@/features/nudges/types";

interface OverviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventOverviewPage({ params }: OverviewPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event: basicEvent, role } = eventData;
  const canSeeAnalytics =
    role === "OWNER" ||
    role === "MANAGER" ||
    role === "FINANCE" ||
    role === "GUEST_MANAGER";

  // Fetch full event with tasks, category, scheduleItems, guests, vendors, budgetPlans, and expenses
  const event = await prisma.event.findUnique({
    where: { id: basicEvent.id },
    include: {
      category: true,
      tasks: true,
      scheduleItems: true,
      guests: {
        select: {
          id: true,
          status: true,
          partySize: true,
        },
      },
      vendors: {
        select: {
          id: true,
          name: true,
          status: true,
          costPaise: true,
          paidPaise: true,
          paymentDueDate: true,
          budgetCategory: true,
        },
      },
      budgetPlans: {
        select: {
          id: true,
          category: true,
          plannedPaise: true,
        },
      },
      expenses: {
        select: {
          id: true,
          category: true,
          amountPaise: true,
          spentOn: true,
        },
      },
      forms: {
        select: {
          id: true,
          title: true,
          status: true,
          maxResponses: true,
          _count: {
            select: { responses: true },
          },
        },
      },
      documents: {
        select: {
          id: true,
          vendorId: true,
          sizeBytes: true,
          category: true,
        },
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
          _count: {
            select: {
              tickets: { where: { status: { not: "CANCELLED" } } },
            },
          },
        },
      },
      tickets: {
        where: { status: { not: "CANCELLED" } },
        select: { id: true, status: true },
      },
      invites: {
        select: { id: true, status: true, createdAt: true },
      },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      },
      readinessSnapshots: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, score: true, createdAt: true },
      },
      nudgeDismissals: {
        where: { userId: sessionUser.id, dismissedUntil: { gt: new Date() } },
        select: { nudgeKey: true },
      },
      aiRecommendations: {
        where: { type: "TEMPLATE", status: "ACTIVE" },
        take: 1,
        select: {
          id: true,
          result: true,
          _count: {
            select: {
              items: { where: { status: "SUGGESTED" } },
            },
          },
        },
      },
      _count: {
        select: {
          aiRecommendations: true,
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const now = new Date();
  const daysInfo = getDaysRemaining(event.startsAt, event.endsAt, now);
  const taskStats = calculateTaskStats(event.tasks, now);
  const guestStats = calculateGuestStats(event.guests);
  const budgetSummary = calculateBudgetSummary({
    totalBudgetPaise: event.totalBudgetPaise,
    budgetPlans: event.budgetPlans,
    vendors: event.vendors,
    expenses: event.expenses,
  });
  const confirmedVendorsCount = event.vendors.filter(
    (v) => v.status === "CONFIRMED" || v.status === "COMPLETED"
  ).length;

  const totalFormResponses = event.forms.reduce(
    (sum, f) => sum + f._count.responses,
    0
  );
  const publishedFormsCount = event.forms.filter(
    (f) => f.status === "PUBLISHED"
  ).length;

  const canSeeDocuments = can(sessionUser, "document:read", event);
  const documentsCount = event.documents?.length || 0;
  const totalSizeBytes = event.documents?.reduce((acc, d) => acc + d.sizeBytes, 0) || 0;
  const totalSizeMB = (totalSizeBytes / (1024 * 1024)).toFixed(1);

  const canSeeTickets = can(sessionUser, "ticket:read", event);
  const totalTicketsSold = event.ticketTypes.reduce(
    (sum, t) => sum + t._count.tickets,
    0
  );
  const totalTicketsAvailable = event.ticketTypes
    .filter((t) => t.isActive)
    .reduce((sum, t) => sum + t.quantityTotal, 0);

  const sharedOccupancy = computeEventOccupancy(
    guestStats.activeHeadcount,
    totalTicketsSold
  );

  const attentionItems = getEventAttentionItems({
    event: {
      ...event,
      paymentType: event.paymentType,
    },
    tasks: event.tasks,
    scheduleItems: event.scheduleItems,
    guests: event.guests,
    vendors: event.vendors,
    budgetPlans: event.budgetPlans,
    expenses: event.expenses,
    forms: event.forms.map((f) => ({
      id: f.id,
      status: f.status,
      maxResponses: f.maxResponses,
      responseCount: f._count.responses,
    })),
    documents: event.documents,
    ticketTypes: event.ticketTypes.map((t) => ({
      id: t.id,
      name: t.name,
      pricePaise: t.pricePaise,
      quantityTotal: t.quantityTotal,
      soldCount: t._count.tickets,
      isActive: t.isActive,
      saleStartsAt: t.saleStartsAt,
      saleEndsAt: t.saleEndsAt,
    })),
    ticketsCompletedCount: totalTicketsSold,
    teamMembers: event.members.map((m) => ({ userId: m.userId, role: m.role })),
    invites: event.invites,
    aiRecommendationsCount: event._count?.aiRecommendations ?? 0,
    latestReadinessSnapshotCreatedAt: event.readinessSnapshots?.[0]?.createdAt ?? null,
    userRole: role,
    now,
  });

  const canSeeReadiness = can(sessionUser, "readiness:use", event);
  const canSeeNudges = can(sessionUser, "nudges:view", event);
  const latestSnapshot = event.readinessSnapshots?.[0] ?? null;

  let smartNudges: SmartNudge[] = [];
  if (canSeeNudges) {
    const readinessFacts = await buildEventReadinessFacts(event.id, now);
    if (readinessFacts) {
      const evalResult = evaluateReadiness(readinessFacts);
      const dismissedKeys = new Set(event.nudgeDismissals?.map((d) => d.nudgeKey) ?? []);
      smartNudges = getSmartNudges(readinessFacts, evalResult, now, dismissedKeys);
    }
  }

  const formattedDate = event.startsAt
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(event.startsAt))
    : "Not scheduled yet";

  const activeTemplateRec = event.aiRecommendations[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Template Plan Banner */}
      {activeTemplateRec && activeTemplateRec._count.items > 0 && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground text-sm sm:text-base">
                Apply the {(activeTemplateRec.result as { templateName?: string })?.templateName || "Event"} plan: review suggested tasks, vendors, budget and forms
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {activeTemplateRec._count.items} suggested items ready for your review. All items remain in suggested status until you accept them.
            </p>
          </div>
          <Button asChild size="sm" className="shrink-0 gap-1.5">
            <Link href={`/dashboard/events/${event.id}/ai`}>
              <span>Review & Apply Plan</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      )}

      {canSeeAnalytics && (
        <div className="flex justify-end -mb-2">
          <Link
            href={`/dashboard/events/${event.id}/analytics`}
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1.5 bg-primary/10 hover:bg-primary/15 px-3 py-1.5 rounded-lg transition-colors"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>See analytics →</span>
          </Link>
        </div>
      )}

      {/* Metrics Cards */}
      <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-4", canSeeReadiness ? "lg:grid-cols-3 xl:grid-cols-6" : "lg:grid-cols-5")}>
        {/* Metric 1: Timeline / Days Remaining */}
        <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Event Timeline
            </CardTitle>
            <Clock className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {daysInfo.label}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {formattedDate}
            </p>
          </CardContent>
        </Card>

        {/* Metric 2: Task Completion */}
        <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Task Completion
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {taskStats.completed} of {taskStats.total} done ({taskStats.percentage}%)
            </div>
            {/* Real Progress Bar */}
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${taskStats.percentage}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {taskStats.total - taskStats.completed} tasks remaining
            </p>
          </CardContent>
        </Card>

        {/* Metric 3: Urgent Tasks */}
        <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Urgent Tasks
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              <span className={taskStats.overdueCount > 0 ? "text-rose-500" : ""}>
                {taskStats.overdueCount} Overdue
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {taskStats.dueSoonCount} task{taskStats.dueSoonCount !== 1 ? "s" : ""} due in next 3 days
            </p>
          </CardContent>
        </Card>

        {/* Metric 4: Schedule */}
        <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Schedule Agenda
            </CardTitle>
            <CalendarDays className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {event.scheduleItems.length === 0
                ? "Not set up yet"
                : `${event.scheduleItems.length} item${event.scheduleItems.length !== 1 ? "s" : ""}`}
            </div>
            <p className="text-xs text-muted-foreground">
              <Link
                href={`/dashboard/events/${event.id}/schedule`}
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>{event.scheduleItems.length === 0 ? "Add schedule →" : "View agenda →"}</span>
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* Metric 5: Budget */}
        <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Budget
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {event.totalBudgetPaise != null
                ? `₹ ${(event.totalBudgetPaise / 100).toLocaleString("en-IN")}`
                : "Not set"}
            </div>
            <p className="text-xs text-muted-foreground">
              {event.paymentType === "FREE" ? "Free Admission" : "Paid Event"}
            </p>
          </CardContent>
        </Card>

        {/* Metric 6: Readiness Score (OWNER & MANAGER only) */}
        {canSeeReadiness && (
          <Card className="relative overflow-hidden border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Readiness Score
              </CardTitle>
              <ClipboardCheck className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="space-y-1">
              {latestSnapshot && latestSnapshot.score !== null ? (
                <>
                  <div className="text-2xl font-bold tracking-tight text-foreground flex items-baseline gap-2">
                    <span>{latestSnapshot.score}%</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {getReadinessScoreLabel(latestSnapshot.score)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    Checked {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(latestSnapshot.createdAt))} •{" "}
                    <Link
                      href={`/dashboard/events/${event.id}/readiness`}
                      className="text-primary hover:underline font-medium"
                    >
                      View check →
                    </Link>
                  </p>
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold tracking-tight text-foreground">
                    Not checked yet
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <Link
                      href={`/dashboard/events/${event.id}/readiness`}
                      className="text-primary hover:underline font-medium inline-flex items-center gap-1"
                    >
                      Run check now →
                    </Link>
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Smart Nudges Section (OWNER & MANAGER only) */}
      {canSeeNudges && smartNudges.length > 0 && (
        <SmartNudgesCard eventId={event.id} initialNudges={smartNudges} />
      )}

      {/* Attention Required Section */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-500" />
                <span>Attention Required</span>
              </CardTitle>
              <CardDescription>
                System checks and action items that require organizer action
              </CardDescription>
            </div>
            {attentionItems.length > 0 && (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                {attentionItems.length} action item{attentionItems.length > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {attentionItems.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  All good!
                </h4>
                <p className="text-xs text-muted-foreground">
                  Nothing requires your attention right now. Your event setup and task deadlines are on track.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {attentionItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border ${
                    item.severity === "critical"
                      ? "border-rose-500/30 bg-rose-500/5"
                      : item.severity === "warning"
                      ? "border-amber-500/30 bg-amber-500/5"
                      : "border-blue-500/30 bg-blue-500/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        item.severity === "critical"
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          : item.severity === "warning"
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      {item.severity === "critical" ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : item.severity === "warning" ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Info className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        {item.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.message}
                      </p>
                    </div>
                  </div>

                  {item.href && item.linkText && (
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      className="shrink-0 self-start sm:self-center text-xs h-8"
                    >
                      <Link href={item.href}>
                        <span>{item.linkText}</span>
                        <ArrowRight className="h-3 w-3 ml-1.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* Metric 1: Registrations & RSVPs */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>Registrations & RSVPs</span>
              </CardTitle>
              <Link
                href={`/dashboard/events/${event.id}/guests`}
                className="text-xs text-primary hover:underline font-medium"
              >
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {sharedOccupancy} of {event.maxCapacity ? event.maxCapacity : "no limit"}
            </div>
            <p className="text-xs text-muted-foreground">
              {guestStats.activeHeadcount} guests · {totalTicketsSold} tickets
            </p>
          </CardContent>
        </Card>

        {/* Metric 2: Confirmed Vendors */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Store className="h-4 w-4 text-primary" />
                <span>Confirmed Vendors</span>
              </CardTitle>
              <Link
                href={`/dashboard/events/${event.id}/vendors`}
                className="text-xs text-primary hover:underline font-medium"
              >
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {confirmedVendorsCount} confirmed of {event.vendors.length}
            </div>
            <p className="text-xs text-muted-foreground">
              {event.vendors.filter((v) => v.status === "COMPLETED").length} completed · {event.vendors.filter((v) => v.status === "NEGOTIATING").length} negotiating
            </p>
          </CardContent>
        </Card>

        {/* Metric 3: Budget Card */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Wallet className="h-4 w-4 text-primary" />
                <span>Budget & Financials</span>
              </CardTitle>
              <Link
                href={`/dashboard/events/${event.id}/budget`}
                className="text-xs text-primary hover:underline font-medium"
              >
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {(!event.totalBudgetPaise || event.totalBudgetPaise === 0) && budgetSummary.spentPaise === 0 ? (
              <div className="space-y-1">
                <div className="text-lg font-semibold text-muted-foreground">
                  Not set up yet
                </div>
                <p className="text-xs text-muted-foreground/80">
                  Set total budget and plans in Budget tab.
                </p>
              </div>
            ) : (
              <>
                <div className="text-xl font-bold tracking-tight text-foreground">
                  {formatINR(budgetSummary.spentPaise + budgetSummary.committedPaise)} of {event.totalBudgetPaise ? formatINR(event.totalBudgetPaise) : "no cap"}
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      budgetSummary.isOverBudget
                        ? "bg-destructive"
                        : budgetSummary.isNearLimit
                        ? "bg-amber-500"
                        : "bg-primary"
                    )}
                    style={{
                      width: `${Math.min(100, Math.max(0, budgetSummary.percentUsed))}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground flex items-center justify-between">
                  <span>Spent: {formatINR(budgetSummary.spentPaise)}</span>
                  <span>Rem: {formatINR(budgetSummary.remainingPaise)}</span>
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Metric 4: Custom Forms Card */}
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span>Custom Forms</span>
              </CardTitle>
              <Link
                href={`/dashboard/events/${event.id}/forms`}
                className="text-xs text-primary hover:underline font-medium"
              >
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {event.forms.length === 0 ? (
              <div className="space-y-1">
                <div className="text-lg font-semibold text-muted-foreground">
                  Not set up yet
                </div>
                <p className="text-xs text-muted-foreground/80">
                  Build registration or inquiry forms.
                </p>
              </div>
            ) : (
              <>
                <div className="text-2xl font-bold tracking-tight text-foreground">
                  {event.forms.length} {event.forms.length === 1 ? "form" : "forms"}, {totalFormResponses} {totalFormResponses === 1 ? "response" : "responses"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {publishedFormsCount} published · {event.forms.filter((f) => f.status === "CLOSED").length} closed
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Metric 5: Documents Card */}
        {canSeeDocuments && (
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Files className="h-4 w-4 text-primary" />
                  <span>Documents</span>
                </CardTitle>
                <Link
                  href={`/dashboard/events/${event.id}/documents`}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  View all →
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {documentsCount === 0 ? (
                <div className="space-y-1">
                  <div className="text-lg font-semibold text-muted-foreground">
                    Not set up yet
                  </div>
                  <p className="text-xs text-muted-foreground/80">
                    Store contracts, invoices, and plans.
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-2xl font-bold tracking-tight text-foreground">
                    {documentsCount} {documentsCount === 1 ? "document" : "documents"}, {totalSizeMB} MB
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {totalSizeMB} MB of 200 MB quota used
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Metric 6: Tickets Card */}
        {canSeeTickets && (
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-primary" />
                  <span>Tickets</span>
                </CardTitle>
                <Link
                  href={`/dashboard/events/${event.id}/tickets`}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  View all →
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {event.ticketTypes.length === 0 ? (
                <div className="space-y-1">
                  <div className="text-lg font-semibold text-muted-foreground">
                    Not set up yet
                  </div>
                  <p className="text-xs text-muted-foreground/80">
                    Create ticket tiers in Tickets tab.
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-2xl font-bold tracking-tight text-foreground">
                    {totalTicketsSold} sold of {totalTicketsAvailable} available
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {event.ticketTypes.filter((t) => t.isActive).length} active tiers · {event.paymentType === "FREE" ? "Free" : "Paid"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Metric: Check-in Card (Phase 7A) */}
        {can(sessionUser, "checkin:tickets", event) && (
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  <span>Door Check-in</span>
                </CardTitle>
                <Link
                  href={`/dashboard/events/${event.id}/checkin`}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  Open Scanner →
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {event.tickets.length === 0 ? (
                <div className="space-y-1">
                  <div className="text-lg font-semibold text-muted-foreground">
                    Not set up yet
                  </div>
                  <p className="text-xs text-muted-foreground/80">
                    No tickets issued yet.
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-2xl font-bold tracking-tight text-foreground">
                    {event.tickets.filter((t) => t.status === "USED").length} of {event.tickets.length} tickets checked in
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {Math.round(
                      (event.tickets.filter((t) => t.status === "USED").length /
                        (event.tickets.length || 1)) *
                        100
                    )}
                    % checked in · Live at door
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Metric 7: Revenue Card (Placeholder until Phase 6B) */}
        {canSeeTickets && (
          <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Coins className="h-4 w-4 text-primary" />
                  <span>Ticket Revenue</span>
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-lg font-semibold text-muted-foreground">
                Not set up yet
              </div>
              <p className="text-xs text-muted-foreground/80">
                Online payment integration arrives in Phase 6B.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Quick Event Summary Card */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <span>Event Snapshot</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-xs text-muted-foreground block font-medium">Category</span>
              <span className="font-semibold text-foreground">{event.category.name}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block font-medium">Event Mode</span>
              <span className="font-semibold text-foreground">{event.mode}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block font-medium">Visibility</span>
              <span className="font-semibold text-foreground">{event.visibility}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block font-medium">Target Audience</span>
              <span className="font-semibold text-foreground">{event.ageGroup || "All age groups"}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-muted-foreground block font-medium">Location / Link</span>
              {event.mode === "ONLINE" ? (
                <div className="flex items-center gap-1.5 text-primary mt-1">
                  <Video className="h-4 w-4 shrink-0" />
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
                    <span className="text-muted-foreground">Online meeting link pending</span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-1">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="font-medium text-foreground">
                    {event.venueName || "Venue address pending"}
                  </span>
                </div>
              )}
            </div>

            {event.description && (
              <div>
                <span className="text-xs text-muted-foreground block font-medium">Description</span>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                  {event.description}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

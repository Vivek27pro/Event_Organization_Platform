import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Calendar,
  AlertTriangle,
  Ticket,
  ShoppingBag,
  Flag,
  UserX,
  ShieldCheck,
  Tag,
  FileText,
  Clock,
  ArrowRight,
} from "lucide-react";

export default async function AdminOverviewPage() {
  await requireAdmin();

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Aggregated metadata queries only (NO personal user or event data loaded)
  const [
    totalUsers,
    newUsers7d,
    disabledUsers,
    eventsByStatusGroup,
    suspendedEvents,
    ticketsIssued,
    ordersCompleted,
    openReports,
    totalCategories,
    recentAdminLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.user.count({ where: { disabledAt: { not: null } } }),
    prisma.event.groupBy({
      by: ["status"],
      _count: { id: true },
    }),
    prisma.event.count({ where: { suspendedAt: { not: null } } }),
    prisma.ticket.count(),
    prisma.order.count({ where: { status: "COMPLETED" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.eventCategory.count(),
    prisma.auditLog.findMany({
      where: { action: { startsWith: "ADMIN_" } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        action: true,
        entityType: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
  ]);

  const statusCounts: Record<string, number> = {
    DRAFT: 0,
    PUBLISHED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  let totalEvents = 0;
  for (const group of eventsByStatusGroup) {
    statusCounts[group.status] = group._count.id;
    totalEvents += group._count.id;
  }

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl w-full">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Platform Administration Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Aggregated system metrics and platform moderation controls. Data minimization enforced.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs bg-card">
            <ShieldCheck className="h-3.5 w-3.5 mr-1 text-emerald-500" />
            Admin Role Enforced
          </Badge>
          {openReports > 0 && (
            <Badge variant="destructive" className="text-xs">
              <Flag className="h-3 w-3 mr-1" />
              {openReports} Open Reports
            </Badge>
          )}
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Users */}
        <Card className="hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Total Registered Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalUsers}</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <Clock className="h-3 w-3 text-primary" />
              <span>+{newUsers7d} in last 7 days</span>
            </p>
          </CardContent>
        </Card>

        {/* Disabled Accounts */}
        <Card className="hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Disabled Accounts</CardTitle>
            <UserX className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{disabledUsers}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Access revoked by platform admins
            </p>
          </CardContent>
        </Card>

        {/* Total Events */}
        <Card className="hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Platform Events</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEvents}</div>
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <span>{statusCounts.PUBLISHED} published</span>
              <span>•</span>
              <span>{statusCounts.DRAFT} drafts</span>
            </div>
          </CardContent>
        </Card>

        {/* Suspended Events */}
        <Card className="hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Suspended Events</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{suspendedEvents}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Hidden from public & sales blocked
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Tickets Issued */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Tickets Issued</CardTitle>
            <Ticket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ticketsIssued}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Across all platform events
            </p>
          </CardContent>
        </Card>

        {/* Completed Orders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Orders Completed</CardTitle>
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ordersCompleted}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Free registration & paid transactions
            </p>
          </CardContent>
        </Card>

        {/* Open Reports */}
        <Card className={openReports > 0 ? "border-destructive/40 bg-destructive/5" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Open Reports</CardTitle>
            <Flag className={`h-4 w-4 ${openReports > 0 ? "text-destructive" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${openReports > 0 ? "text-destructive" : ""}`}>
              {openReports}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {openReports === 0 ? "No open moderation flags" : "Require admin review"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Events By Status Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Events by Status</CardTitle>
          <CardDescription>
            High-level distribution of all events created on the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-card border border-border">
              <span className="text-xs text-muted-foreground uppercase font-semibold">Published</span>
              <p className="text-2xl font-bold text-emerald-500 mt-1">{statusCounts.PUBLISHED}</p>
            </div>
            <div className="p-4 rounded-lg bg-card border border-border">
              <span className="text-xs text-muted-foreground uppercase font-semibold">Drafts</span>
              <p className="text-2xl font-bold text-muted-foreground mt-1">{statusCounts.DRAFT}</p>
            </div>
            <div className="p-4 rounded-lg bg-card border border-border">
              <span className="text-xs text-muted-foreground uppercase font-semibold">Completed</span>
              <p className="text-2xl font-bold text-primary mt-1">{statusCounts.COMPLETED}</p>
            </div>
            <div className="p-4 rounded-lg bg-card border border-border">
              <span className="text-xs text-muted-foreground uppercase font-semibold">Cancelled</span>
              <p className="text-2xl font-bold text-destructive mt-1">{statusCounts.CANCELLED}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Navigation Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Module Links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Moderation & Tools</CardTitle>
            <CardDescription>Direct navigation to administrative surfaces.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link
              href="/admin/users"
              className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">User Management</p>
                  <p className="text-xs text-muted-foreground">View metadata, search, enable or disable users</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            <Link
              href="/admin/events"
              className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">Event Moderation</p>
                  <p className="text-xs text-muted-foreground">Audit event metadata, suspend or unsuspend events</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            <Link
              href="/admin/categories"
              className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Tag className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">Category Management</p>
                  <p className="text-xs text-muted-foreground">Manage {totalCategories} categories, hide or rename</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            <Link
              href="/admin/reports"
              className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Flag className="h-4 w-4 text-destructive" />
                <div>
                  <p className="text-sm font-medium">Trust & Safety Reports</p>
                  <p className="text-xs text-muted-foreground">Review incoming community flags and take action</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </CardContent>
        </Card>

        {/* Latest Admin Activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Admin Actions</CardTitle>
              <CardDescription>Latest immutable audit log events.</CardDescription>
            </div>
            <Link
              href="/admin/log"
              className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
            >
              <span>Full Log</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentAdminLogs.length === 0 ? (
              <div className="h-40 flex flex-col items-center justify-center text-center text-muted-foreground">
                <FileText className="h-8 w-8 mb-2 opacity-30" />
                <p className="text-xs">No admin actions recorded yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentAdminLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between text-xs py-2 border-b border-border last:border-0"
                  >
                    <div>
                      <span className="font-semibold text-foreground">
                        {log.action.replace("ADMIN_", "")}
                      </span>
                      <span className="text-muted-foreground ml-1.5">
                        on {log.entityType}
                      </span>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        By {log.user?.name || "System"}
                      </p>
                    </div>
                    <span className="text-muted-foreground shrink-0 text-[11px]">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

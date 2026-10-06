import Link from "next/link";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Calendar,
  Shield,
  Sparkles,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

export default async function DashboardPage() {
  const sessionUser = await requireUser();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
  });

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="dashboard" />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-foreground">Dashboard</h1>
            <Badge variant="outline" className="text-xs ml-2">
              Phase 2 Active
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="default" size="sm" asChild>
              <Link href="/dashboard/events/new">
                <Calendar className="h-4 w-4 mr-1.5" />
                Create Event
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/events">
                My Events
              </Link>
            </Button>
          </div>
        </header>

        {/* Dashboard Shell Content */}
        <div className="p-6 md:p-8 space-y-6 max-w-6xl">
          {/* Welcome Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 md:p-8">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                <Sparkles className="h-4 w-4" />
                <span>Protected Member Shell</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                Welcome back, {user?.name || "User"}!
              </h2>
              <p className="text-muted-foreground text-sm max-w-xl">
                You are securely logged into the Event Organization Platform. Your account role
                and session credentials have been authenticated.
              </p>
            </div>
          </div>

          {/* Account Profile Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase font-semibold">
                  Global Role
                </CardDescription>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <span>{user?.globalRole || "USER"}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {user?.globalRole === "ADMIN"
                    ? "Full administrative access to platform settings"
                    : "Standard user permissions with event collaboration features"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase font-semibold">
                  Intended Platform Use
                </CardDescription>
                <CardTitle className="text-xl capitalize">
                  {user?.intendedUse?.replace(/_/g, " ").toLowerCase() || "Not specified"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Configured during registration to tailor upcoming event features
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase font-semibold">
                  Email Verification Status
                </CardDescription>
                <CardTitle className="text-xl flex items-center gap-2">
                  {user?.emailVerifiedAt ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Verified</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-5 w-5 text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400">Pending</span>
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {user?.emailVerifiedAt
                    ? `Verified on ${new Date(user.emailVerifiedAt).toLocaleDateString()}`
                    : "Use the link printed in server console to complete verification"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions & Placeholder Area */}
          <Card className="border-dashed border-2">
            <CardHeader>
              <CardTitle className="text-lg">Event Workspace (Phase 2)</CardTitle>
              <CardDescription>
                Event creation, public pages, ticketing, and collaborator invitations will appear here in Phase 2.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-44 flex flex-col items-center justify-center text-center text-muted-foreground">
              <Calendar className="h-10 w-10 mb-2 opacity-40" />
              <p className="text-sm font-medium">No active events yet</p>
              <p className="text-xs max-w-sm mt-1">
                Phase 1 foundation is complete. In Phase 2, you can launch conferences, weddings, or meetups.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

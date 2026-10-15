import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  LayoutDashboard,
  User,
  LogOut,
  CalendarCheck2,
  Ticket,
  Bell,
} from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { auth } from "@/auth";
import { NotificationBell } from "@/components/notifications/notification-bell";

interface DashboardSidebarProps {
  activeTab?: "dashboard" | "events" | "calendar" | "my-tickets" | "notifications" | "profile";
}

export async function DashboardSidebar({ activeTab }: DashboardSidebarProps) {
  const session = await auth();
  const user = session?.user;

  return (
    <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border bg-card/60 backdrop-blur-md flex flex-col shrink-0">
      {/* Brand Header */}
      <div className="h-16 px-4 border-b border-border flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5 font-bold text-lg">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
            <Calendar className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Event Platform</span>
        </Link>
        <NotificationBell />
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-4 px-3 space-y-1">
        <Link
          href="/dashboard"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "dashboard"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Dashboard</span>
        </Link>

        <Link
          href="/dashboard/events"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "events"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <CalendarCheck2 className="h-4 w-4" />
          <span>Events</span>
        </Link>

        <Link
          href="/dashboard/notifications"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "notifications"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Bell className="h-4 w-4" />
          <span>Notifications</span>
        </Link>

        <Link
          href="/dashboard/calendar"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "calendar"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Calendar</span>
        </Link>

        <Link
          href="/dashboard/my-tickets"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "my-tickets"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>My Tickets</span>
        </Link>

        <Link
          href="/profile"
          className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === "profile"
              ? "bg-primary/10 text-primary font-semibold"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Profile Settings</span>
        </Link>

        <div className="pt-6 px-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Upcoming Modules
          </p>
          <div className="space-y-1 text-xs text-muted-foreground/70">
            <div className="flex items-center gap-2 py-1.5">
              <div className="h-1.5 w-1.5 rounded-full bg-border" />
              <span>Control Center (Phase 3)</span>
            </div>
            <div className="flex items-center gap-2 py-1.5">
              <div className="h-1.5 w-1.5 rounded-full bg-border" />
              <span>Budgeting (Phase 4)</span>
            </div>
            <div className="flex items-center gap-2 py-1.5">
              <div className="h-1.5 w-1.5 rounded-full bg-border" />
              <span>Ticketing & Registration (Phase 6)</span>
            </div>
          </div>
        </div>
      </div>

      {/* User footer & Logout */}
      <div className="p-4 border-t border-border mt-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-9 w-9 shrink-0 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
              {(user?.name || "U")[0]?.toUpperCase()}
            </div>
            <div className="truncate">
              <p className="text-sm font-medium text-foreground truncate">
                {user?.name || "User"}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>

          <form action={logoutAction}>
            <Button
              variant="ghost"
              size="icon"
              type="submit"
              title="Log Out"
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </aside>
  );
}

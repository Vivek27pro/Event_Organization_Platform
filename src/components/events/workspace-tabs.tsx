"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CheckSquare, CalendarDays, Users, Store, Wallet, FileText, Files, Ticket, QrCode, BarChart3, Sparkles, ClipboardCheck, Settings, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkspaceTabsProps {
  eventId: string;
  userRole?: string | null;
}

export function WorkspaceTabs({ eventId, userRole }: WorkspaceTabsProps) {
  const pathname = usePathname();

  const baseUrl = `/dashboard/events/${eventId}`;

  if (pathname.endsWith("/edit")) {
    return (
      <div className="border-b border-border bg-card/40 backdrop-blur-sm -mx-4 px-4 sm:-mx-6 sm:px-6 mb-6 py-2.5">
        <Link
          href={`${baseUrl}/settings`}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Event Settings</span>
        </Link>
      </div>
    );
  }

  const canSeeDocuments =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER" ||
    userRole === "FINANCE";

  const canSeeTickets =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER" ||
    userRole === "FINANCE" ||
    userRole === "GUEST_MANAGER";

  const canSeeCheckIn =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER" ||
    userRole === "GUEST_MANAGER" ||
    userRole === "VOLUNTEER";

  const canSeeAnalytics =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER" ||
    userRole === "FINANCE" ||
    userRole === "GUEST_MANAGER";

  const canSeeAI =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER";

  const canSeeReadiness =
    !userRole ||
    userRole === "OWNER" ||
    userRole === "MANAGER";

  const tabs = [
    {
      name: "Overview",
      href: baseUrl,
      icon: LayoutDashboard,
      isActive: pathname === baseUrl,
    },
    {
      name: "Tasks",
      href: `${baseUrl}/tasks`,
      icon: CheckSquare,
      isActive: pathname.startsWith(`${baseUrl}/tasks`),
    },
    {
      name: "Schedule",
      href: `${baseUrl}/schedule`,
      icon: CalendarDays,
      isActive: pathname.startsWith(`${baseUrl}/schedule`),
    },
    {
      name: "Guests",
      href: `${baseUrl}/guests`,
      icon: Users,
      isActive: pathname.startsWith(`${baseUrl}/guests`),
    },
    {
      name: "Vendors",
      href: `${baseUrl}/vendors`,
      icon: Store,
      isActive: pathname.startsWith(`${baseUrl}/vendors`),
    },
    {
      name: "Budget",
      href: `${baseUrl}/budget`,
      icon: Wallet,
      isActive: pathname.startsWith(`${baseUrl}/budget`),
    },
    {
      name: "Forms",
      href: `${baseUrl}/forms`,
      icon: FileText,
      isActive: pathname.startsWith(`${baseUrl}/forms`),
    },
    ...(canSeeDocuments
      ? [
          {
            name: "Documents",
            href: `${baseUrl}/documents`,
            icon: Files,
            isActive: pathname.startsWith(`${baseUrl}/documents`),
          },
        ]
      : []),
    ...(canSeeTickets
      ? [
          {
            name: "Tickets",
            href: `${baseUrl}/tickets`,
            icon: Ticket,
            isActive: pathname.startsWith(`${baseUrl}/tickets`),
          },
        ]
      : []),
    ...(canSeeCheckIn
      ? [
          {
            name: "Check-in",
            href: `${baseUrl}/checkin`,
            icon: QrCode,
            isActive: pathname.startsWith(`${baseUrl}/checkin`),
          },
        ]
      : []),
    ...(canSeeAnalytics
      ? [
          {
            name: "Analytics",
            href: `${baseUrl}/analytics`,
            icon: BarChart3,
            isActive: pathname.startsWith(`${baseUrl}/analytics`),
          },
        ]
      : []),
    ...(canSeeAI
      ? [
          {
            name: "AI Co-Pilot",
            href: `${baseUrl}/ai`,
            icon: Sparkles,
            isActive: pathname.startsWith(`${baseUrl}/ai`),
          },
        ]
      : []),
    ...(canSeeReadiness
      ? [
          {
            name: "Readiness",
            href: `${baseUrl}/readiness`,
            icon: ClipboardCheck,
            isActive: pathname.startsWith(`${baseUrl}/readiness`),
          },
        ]
      : []),
    {
      name: "Settings",
      href: `${baseUrl}/settings`,
      icon: Settings,
      isActive: pathname.startsWith(`${baseUrl}/settings`),
    },
  ];

  return (
    <div className="border-b border-border bg-card/40 backdrop-blur-sm -mx-4 px-4 sm:-mx-6 sm:px-6 mb-6">
      <nav
        aria-label="Event workspace navigation"
        className="flex space-x-2 sm:space-x-4 overflow-x-auto scrollbar-none py-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.name}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors min-h-[44px]",
                tab.isActive
                  ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

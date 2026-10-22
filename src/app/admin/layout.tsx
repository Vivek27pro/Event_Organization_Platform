import { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/permissions";
import {
  Users,
  Calendar,
  Tag,
  Flag,
  FileText,
  LayoutDashboard,
  ArrowLeft,
  Shield,
} from "lucide-react";
import { AdminNavMobile } from "@/components/admin/admin-nav-mobile";

export const metadata: Metadata = {
  title: "Platform Administration — Event Organization Platform",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Strict admin guard: 404 for anyone unauthorized
  const admin = await requireAdmin();

  // Enforce Cache-Control: no-store header for all admin surfaces
  const reqHeaders = await headers();
  void reqHeaders; // Triggers dynamic rendering

  const navLinks = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/events", label: "Events", icon: Calendar },
    { href: "/admin/categories", label: "Categories", icon: Tag },
    { href: "/admin/reports", label: "Reports", icon: Flag },
    { href: "/admin/log", label: "Audit Log", icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Skip to main content link for screen readers */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* Desktop Admin Sidebar */}
      <aside
        className="hidden md:flex w-64 border-r border-border bg-card/70 backdrop-blur-md flex-col shrink-0"
        aria-label="Admin Navigation"
      >
        <div className="h-16 px-5 border-b border-border flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-2.5 font-bold text-base">
            <div className="h-8 w-8 rounded-lg bg-destructive/15 border border-destructive/30 flex items-center justify-center text-destructive">
              <Shield className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold tracking-tight uppercase text-destructive">
                Admin Center
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">
                Platform Safety
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1" aria-label="Administration Modules">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Admin User Info & Exit */}
        <div className="p-4 border-t border-border mt-auto space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs">
              {(admin.name || "A")[0]?.toUpperCase()}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-foreground truncate">
                {admin.name || "Administrator"}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">{admin.email}</p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="flex items-center justify-center gap-2 w-full py-1.5 px-3 rounded-md text-xs font-medium border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Workspace</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden h-16 border-b border-border bg-card px-4 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2 font-bold text-sm">
          <div className="h-7 w-7 rounded-md bg-destructive/15 border border-destructive/30 flex items-center justify-center text-destructive">
            <Shield className="h-3.5 w-3.5" />
          </div>
          <span className="font-semibold text-destructive">Admin Center</span>
        </Link>
        <AdminNavMobile links={navLinks} />
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 flex flex-col min-w-0" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}

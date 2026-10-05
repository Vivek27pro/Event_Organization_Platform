import Link from "next/link";
import { CheckCircle2, Database, Layers, ShieldCheck, Zap } from "lucide-react";

/**
 * Phase 0 — Home page.
 * Confirms the app runs, the design system is wired up, and database is active.
 */
export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Dynamic gradient background elements */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[550px] w-[550px] rounded-full bg-primary/15 blur-[140px]" />
        <div className="absolute bottom-10 right-10 h-[400px] w-[400px] rounded-full bg-accent/15 blur-[120px]" />
      </div>

      <div className="text-center space-y-8 max-w-3xl">
        {/* Status Badge */}
        <div className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card/80 backdrop-blur-md px-4 py-1.5 shadow-sm">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Phase 0 Foundation Ready
          </span>
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-4">
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight">
            <span className="bg-gradient-to-r from-primary via-indigo-500 to-accent bg-clip-text text-transparent">
              Event Platform
            </span>
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
            The next-generation universal event organization platform with AI co-pilot,
            instant check-ins, ticketing, and real-time operations.
          </p>
        </div>

        {/* Status cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-left">
          <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/40">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-card-foreground text-sm">Next.js 16</h2>
                <p className="text-xs text-muted-foreground">App Router & TS</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-accent font-medium mt-3">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Initialized</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/40">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-accent/10 text-accent">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-card-foreground text-sm">PostgreSQL</h2>
                <p className="text-xs text-muted-foreground">Prisma ORM</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-accent font-medium mt-3">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Connected & Migrated</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/40">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-secondary text-secondary-foreground">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-card-foreground text-sm">Design & Logic</h2>
                <p className="text-xs text-muted-foreground">Tailwind + shadcn/ui</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-accent font-medium mt-3">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Configured</span>
            </div>
          </div>
        </div>

        {/* Action Links */}
        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-5 py-2.5 text-sm font-medium shadow-sm hover:opacity-90 transition-opacity"
          >
            Create Account
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card hover:bg-muted text-card-foreground px-5 py-2.5 text-sm font-medium shadow-sm transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card hover:bg-muted text-card-foreground px-5 py-2.5 text-sm font-medium shadow-sm transition-colors"
          >
            Dashboard
          </Link>
          <Link
            href="/api/health"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-lg border border-border/60 bg-muted/50 hover:bg-muted text-muted-foreground px-4 py-2.5 text-sm font-medium shadow-sm transition-colors"
          >
            <Layers className="h-4 w-4" />
            /api/health
          </Link>
        </div>
      </div>
    </main>
  );
}

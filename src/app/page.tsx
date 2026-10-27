import Link from "next/link";
import { Metadata } from "next";
import { auth } from "@/auth";
import { getAllTemplates } from "@/features/templates/registry";
import { getSiteUrl } from "@/lib/site-url";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sparkles,
  ArrowRight,
  Compass,
  CheckCircle2,
  Calendar,
  Clock,
  Users,
  Briefcase,
  Wallet,
  FileText,
  Files,
  QrCode,
  Bot,
  BarChart3,
  ShieldCheck,
  ChevronRight,
  Check,
  HelpCircle,
} from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();

  return {
    title: "Event Organization Platform — Plan, Manage & Run Events",
    description:
      "All-in-one event management platform with milestone task tracking, attendee RSVPs, free ticketing with QR check-in, vendor tracking, and AI assistance.",
    alternates: {
      canonical: `${siteUrl}/`,
    },
    openGraph: {
      title: "Event Organization Platform — Plan, Manage & Run Events",
      description:
        "All-in-one event management platform with milestone task tracking, attendee RSVPs, free ticketing with QR check-in, vendor tracking, and AI assistance.",
      url: `${siteUrl}/`,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: "Event Organization Platform — Plan, Manage & Run Events",
      description:
        "All-in-one event management platform with milestone task tracking, attendee RSVPs, free ticketing with QR check-in, vendor tracking, and AI assistance.",
    },
  };
}

export default async function HomePage() {
  const session = await auth();
  const isLoggedIn = Boolean(session?.user);
  const templates = getAllTemplates();
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Skip to main content for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-semibold shadow-md"
      >
        Skip to main content
      </a>

      {/* 1. Header */}
      <header className="border-b border-border bg-card/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-primary via-indigo-500 to-accent bg-clip-text text-transparent"
            >
              EventPlatform
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
              <Link href="/templates" className="hover:text-foreground transition-colors">
                Templates
              </Link>
              <Link href="/explore" className="hover:text-foreground transition-colors">
                Explore
              </Link>
              <a href="#how-it-works" className="hover:text-foreground transition-colors">
                How it works
              </a>
              <a href="#features" className="hover:text-foreground transition-colors">
                Features
              </a>
              <a href="#faq" className="hover:text-foreground transition-colors">
                FAQ
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <Button size="sm" asChild>
                <Link href="/dashboard">
                  <span>Go to dashboard</span>
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Login</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/register">Register</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden py-20 sm:py-28 px-4 border-b border-border/60">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Universal Event Management</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-foreground leading-tight">
                Everything you need to organize an event, in one place
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                Coordinate schedules, manage attendee lists and free digital ticketing, track vendors and budgets, and streamline day-of door operations.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Button size="lg" asChild className="gap-2 shadow-sm text-sm">
                <Link href={isLoggedIn ? "/dashboard/events/new" : "/register"}>
                  <span>Create your event</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild className="gap-2 text-sm">
                <Link href="/explore">
                  <Compass className="h-4 w-4" />
                  <span>Explore events</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* 3. How It Works Section */}
        <section id="how-it-works" className="py-20 px-4 max-w-6xl mx-auto border-b border-border/60 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
              How it works
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              From the initial idea to post-event wrap-up in four clear stages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl border border-border bg-card/60 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base">
                1
              </div>
              <h3 className="font-bold text-base text-foreground">Create</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Set up your event with our step-by-step wizard or choose from ready-made blueprints for weddings, conferences, birthdays, and webinars.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-border bg-card/60 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base">
                2
              </div>
              <h3 className="font-bold text-base text-foreground">Plan with AI suggestions</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Generate tailored milestone task boards, supplier checklists, and budget allocations. Every recommendation stays in review until you accept it.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-border bg-card/60 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base">
                3
              </div>
              <h3 className="font-bold text-base text-foreground">Invite and sell tickets</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Distribute personalized RSVP links, collect custom attendee registration forms, and issue digital passes with free instant ticketing.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-border bg-card/60 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base">
                4
              </div>
              <h3 className="font-bold text-base text-foreground">Run the day with check-in</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Scan attendee QR codes at the door with camera or barcode scanners, track live admission headcounts, and execute your agenda timeline.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Features Grid */}
        <section id="features" className="py-20 px-4 max-w-6xl mx-auto border-b border-border/60 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
              Built for every phase of event operations
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Comprehensive tools designed to replace fragmented spreadsheets, disconnected chats, and scattered notes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Feature 1 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 w-fit">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Tasks and Timeline</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Prioritized checklists, automated overdue notifications, and milestone timeline countdowns based on your event date.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 w-fit">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Guests and RSVP</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Roster management with CSV imports, party-size tracking, secure personalized RSVP tokens, and real-time attendance status.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Vendors and Budget</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Track supplier pipelines, payment schedules, planned budget envelopes, and out-of-pocket expenses in Indian Rupees.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 w-fit">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Custom Forms</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Drag-and-drop builder with 10 field types, anti-spam honeypot guards, and instant CSV response downloads.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 w-fit">
                <Files className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Document Storage</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Securely store vendor contracts, venue permits, and invoices with magic-byte content validation outside the public web root.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 w-fit">
                <QrCode className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Ticketing with QR Check-in</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Issue unique digital ticket passes with verifiable QR codes. Scan tickets via web camera or manual code entry at entry gates.
              </p>
            </div>

            {/* Feature 7 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary w-fit">
                <Bot className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">AI Co-Pilot Suggestions</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Get intelligent suggestions for tasks, vendors, and agendas. Every recommendation requires your explicit approval before adding.
              </p>
            </div>

            {/* Feature 8 */}
            <div className="p-5 rounded-2xl border border-border bg-card/50 space-y-2.5">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 w-fit">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-foreground">Analytics and Nudges</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Control center readiness score, attendance trends, registration breakdowns, and time-sensitive operational reminders.
              </p>
            </div>
          </div>
        </section>

        {/* 5. AI Section */}
        <section className="py-20 px-4 max-w-4xl mx-auto border-b border-border/60 space-y-6">
          <div className="p-8 rounded-3xl border border-primary/20 bg-primary/5 space-y-6 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Transparent AI Architecture</span>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                AI suggests. You stay in complete control.
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                The AI co-pilot produces suggestions for tasks, vendors, and budgets to save you hours of manual setup. Nothing is ever added to your event without your direct review and approval.
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Event briefs are sent strictly to your configured AI provider (local Ollama or hosted provider). Attendee lists, personal emails, phone numbers, and payment details are never included in AI prompts.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3 rounded-xl bg-card border border-border text-foreground font-medium">
                ✓ Human-in-the-loop review
              </div>
              <div className="p-3 rounded-xl bg-card border border-border text-foreground font-medium">
                ✓ Zero automatic entity creation
              </div>
              <div className="p-3 rounded-xl bg-card border border-border text-foreground font-medium">
                ✓ Strict attendee PII exclusion
              </div>
            </div>
          </div>
        </section>

        {/* 6. Template Examples Section */}
        <section className="py-20 px-4 max-w-6xl mx-auto border-b border-border/60 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
                Ready-made event templates
              </h2>
              <p className="text-sm text-muted-foreground">
                Start from a tailored blueprint or customize every aspect for your own event.
              </p>
            </div>

            <Button variant="outline" asChild size="sm" className="self-start sm:self-auto gap-1.5">
              <Link href="/templates">
                <span>View all {templates.length} templates</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.slice(0, 6).map((template) => (
              <Card
                key={template.slug}
                className="border-border/80 bg-card/60 backdrop-blur-xs flex flex-col justify-between hover:border-primary/40 transition-colors shadow-xs"
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[11px] font-mono capitalize">
                      {template.categorySlug}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] uppercase font-bold">
                      {template.defaultMode.replace("_", " ")}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg font-bold text-foreground">
                    {template.name}
                  </CardTitle>
                  <CardDescription className="text-xs line-clamp-2">
                    {template.shortDescription}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                    <span>{template.tasks.length} milestone tasks</span>
                    <span>{template.suggestedExpectedAttendees.min}–{template.suggestedExpectedAttendees.max} guests</span>
                  </div>
                </CardContent>

                <CardFooter className="pt-2 border-t border-border/60 flex items-center justify-between gap-3">
                  <Button variant="ghost" size="sm" asChild className="w-full text-xs">
                    <Link href={`/templates/${template.slug}`}>
                      <span>Inspect Plan</span>
                    </Link>
                  </Button>
                  <Button size="sm" asChild className="w-full text-xs">
                    <Link href={`/dashboard/events/new?template=${template.slug}`}>
                      <span>Use Template</span>
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>

        {/* 7. Payments and Vendors Honesty Section */}
        <section className="py-20 px-4 max-w-4xl mx-auto border-b border-border/60 space-y-6">
          <div className="p-8 rounded-3xl border border-border bg-card/60 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Current Capabilities & Roadmap
            </h2>
            <div className="space-y-3 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <p>
                <strong>Ticketing:</strong> Free ticketing now, online payments coming soon. You can issue digital admission passes, download print-friendly QR passes, and check in attendees at the door today. Paid ticket tiers can be previewed, but transactions will go live in an upcoming release.
              </p>
              <p>
                <strong>Vendors:</strong> Vendor tracking for organizers; a vendor portal is planned. You can currently organize vendor directories, record contract costs, monitor payment milestones, and store vendor agreements. External vendor logins and open marketplaces will arrive in future updates.
              </p>
            </div>
          </div>
        </section>

        {/* 8. Accessible FAQ Accordion */}
        <section id="faq" className="py-20 px-4 max-w-4xl mx-auto border-b border-border/60 space-y-8">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-muted-foreground">
              Straightforward answers about our tools, data privacy, and feature availability.
            </p>
          </div>

          <div className="space-y-3">
            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>What is EventPlatform?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                An all-in-one web platform for planning, managing, and running in-person, online, and hybrid events. It brings task checklists, attendee RSVPs, free ticketing with QR check-in, vendor tracking, custom forms, document storage, and AI planning assistance into one workspace.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Who is it for?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                Event organizers, committee heads, wedding planners, corporate team leads, and campus coordinators who need structured tools to run events smoothly from start to finish.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Is it free?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                Yes. Event organization, task management, team collaboration, attendee RSVP tracking, and free digital ticket issuance are completely free to use.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Are payments live?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                No, coming soon. Free ticketing is fully functional today. Paid ticket processing is configured in preview mode and will go live once payment gateway integration is finalized.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Is my guest data private?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                Yes. Attendee records, email addresses, phone numbers, and form responses are accessible strictly to authorized event team members based on their permissions. Data is never shared or sold.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Can I use it for a custom event type?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                Yes. While we provide 7 pre-built templates, you can create custom events of any kind and define your own categories, schedules, custom registration forms, and task checklists.
              </p>
            </details>

            <details className="group rounded-xl border border-border bg-card/60 p-4 transition-colors open:bg-card">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center justify-between list-none">
                <span>Does AI create things automatically?</span>
                <span className="text-muted-foreground group-open:rotate-90 transition-transform">▸</span>
              </summary>
              <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                No. The AI co-pilot only suggests tasks, vendor types, budgets, and forms. You have full oversight and must explicitly accept an item before it is created in your event.
              </p>
            </details>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 px-4 max-w-4xl mx-auto text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Start organizing your event today
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Create an account or start with one of our ready-made templates in minutes.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Button size="lg" asChild className="gap-2">
              <Link href={isLoggedIn ? "/dashboard/events/new" : "/register"}>
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/templates">Browse Templates</Link>
            </Button>
          </div>
        </section>
      </main>

      {/* 9. Footer */}
      <footer className="border-t border-border py-12 px-4 bg-card/40">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <span className="font-bold text-base text-foreground tracking-tight">
                EventPlatform
              </span>
              <p className="text-xs text-muted-foreground">
                Free ticketing now, online payments coming soon. Vendor tracking for organizers; a vendor portal is planned.
              </p>
            </div>

            <nav className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-muted-foreground">
              <Link href="/templates" className="hover:text-foreground transition-colors">
                Templates
              </Link>
              <Link href="/explore" className="hover:text-foreground transition-colors">
                Explore
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition-colors">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-foreground transition-colors">
                Terms
              </Link>
              <Link href="/login" className="hover:text-foreground transition-colors">
                Login
              </Link>
              <Link href="/register" className="hover:text-foreground transition-colors">
                Register
              </Link>
            </nav>
          </div>

          <div className="pt-6 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
            <p>© {new Date().getFullYear()} Event Organization Platform. All rights reserved.</p>
            {contactEmail && (
              <p>
                Contact: <a href={`mailto:${contactEmail}`} className="underline hover:text-foreground">{contactEmail}</a>
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

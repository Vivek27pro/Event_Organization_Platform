import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getTemplateBySlug, TEMPLATE_SLUGS } from "@/features/templates/registry";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  ArrowRight,
  Clock,
  Briefcase,
  Wallet,
  Calendar,
  FileText,
  Users,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { FORM_TEMPLATES } from "@/features/forms/templates";

interface TemplateDetailsPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return TEMPLATE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: TemplateDetailsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  if (!template) {
    return {
      title: "Template Not Found",
    };
  }

  return {
    title: `${template.name} Event Template | Event Organization Platform`,
    description: template.shortDescription,
  };
}

export default async function TemplateDetailsPage({ params }: TemplateDetailsPageProps) {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  if (!template) {
    notFound();
  }

  const useTemplateUrl = `/dashboard/events/new?template=${template.slug}`;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Navigation Header */}
      <header className="border-b border-border bg-card/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/templates"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Templates</span>
            </Link>
            <span className="text-border">/</span>
            <span className="text-sm font-semibold text-foreground truncate max-w-[200px] sm:max-w-none">
              {template.name}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button size="sm" asChild>
              <Link href={useTemplateUrl}>
                <span>Use this template</span>
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-10 w-full space-y-10">
        {/* Template Overview Banner */}
        <div className="space-y-4 pb-8 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-xs font-mono capitalize">
              {template.categorySlug}
            </Badge>
            <Badge
              variant="secondary"
              className={`text-[10px] uppercase font-bold tracking-wider ${
                template.defaultMode === "ONLINE"
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                  : template.defaultMode === "HYBRID"
                  ? "bg-purple-500/10 text-purple-600 dark:text-purple-400"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {template.defaultMode.replace("_", " ")}
            </Badge>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                {template.name}
              </h1>
              <p className="text-base text-muted-foreground leading-relaxed">
                {template.shortDescription}
              </p>
            </div>

            <div className="shrink-0 flex flex-col gap-2">
              <Button size="lg" asChild className="gap-2 shadow-sm">
                <Link href={useTemplateUrl}>
                  <Sparkles className="h-4 w-4" />
                  <span>Start with this template</span>
                </Link>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                Free to use • All fields editable
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-primary" /> Suggested Audience
              </span>
              <p className="font-semibold text-sm text-foreground">
                {template.suggestedExpectedAttendees.min}–{template.suggestedExpectedAttendees.max} attendees
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" /> Milestone Tasks
              </span>
              <p className="font-semibold text-sm text-foreground">
                {template.tasks.length} structured to-dos
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-primary" /> Vendor Types
              </span>
              <p className="font-semibold text-sm text-foreground">
                {template.vendorTypes.length} suppliers
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-primary" /> Schedule
              </span>
              <p className="font-semibold text-sm text-foreground">
                {template.scheduleSkeleton.length} agenda items
              </p>
            </div>
          </div>
        </div>

        {/* What You Get Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>What this blueprint includes</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {template.whatYouGetSummary.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3.5 rounded-xl border border-border/80 bg-card/50 text-xs text-foreground"
              >
                <span className="text-primary font-bold text-sm leading-none mt-0.5">✓</span>
                <span className="leading-relaxed">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Section 1: Milestone Tasks Timeline */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-500" />
                <span>Milestone Task Timeline ({template.tasks.length} tasks)</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tasks are scheduled relative to event day and calculate real deadlines automatically when you apply the plan.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {template.tasks.map((task, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card/60 text-xs"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-foreground">{task.title}</span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold ${
                        task.priority === "HIGH"
                          ? "border-red-500/40 text-red-600 dark:text-red-400"
                          : task.priority === "MEDIUM"
                          ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                          : "border-blue-500/40 text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      {task.priority}
                    </Badge>
                  </div>
                  {task.description && (
                    <p className="text-muted-foreground leading-relaxed">{task.description}</p>
                  )}
                </div>

                <div className="shrink-0 self-start sm:self-center">
                  <Badge variant="secondary" className="text-[11px] font-mono">
                    {task.daysBeforeEvent === 0 ? "Event Day" : `${task.daysBeforeEvent} days before`}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Budget Split & Vendor Categories */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Budget Split */}
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <Wallet className="h-5 w-5 text-emerald-500" />
                <span>Sample Budget Allocation</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Recommended percentage split across typical expense categories.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card/60 space-y-3">
              <div className="flex h-3 w-full rounded-full overflow-hidden bg-muted">
                {template.budgetSplit.map((b, idx) => (
                  <div
                    key={idx}
                    style={{ width: `${b.percentage}%` }}
                    className={`h-full ${
                      idx % 5 === 0
                        ? "bg-primary"
                        : idx % 5 === 1
                        ? "bg-indigo-500"
                        : idx % 5 === 2
                        ? "bg-emerald-500"
                        : idx % 5 === 3
                        ? "bg-amber-500"
                        : "bg-purple-500"
                    }`}
                    title={`${b.category}: ${b.percentage}%`}
                  />
                ))}
              </div>

              <div className="space-y-2 pt-2">
                {template.budgetSplit.map((b, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{b.category}</span>
                    <span className="font-mono text-muted-foreground">{b.percentage}% of total budget</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Vendor Categories */}
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-amber-500" />
                <span>Recommended Vendor Services</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Service categories ready to organize quotes, invoices, and payment schedules.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {template.vendorTypes.map((vt, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-border bg-card/60 flex items-center gap-2 text-xs"
                >
                  <Briefcase className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="font-semibold text-foreground">{vt.replace("_", " ")}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 3: Schedule Skeleton */}
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Calendar className="h-5 w-5 text-purple-500" />
              <span>Sample Event Day Schedule</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Standard session blocks with offsets relative to your event start time.
            </p>
          </div>

          <div className="space-y-2.5">
            {template.scheduleSkeleton.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card/60 text-xs"
              >
                <div className="space-y-1">
                  <span className="font-semibold text-sm text-foreground">{item.title}</span>
                  {item.description && (
                    <p className="text-muted-foreground">{item.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    +{item.startOffsetMinutes}m
                  </Badge>
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    {item.durationMinutes} min
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 4: Recommended Attendee Forms */}
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <FileText className="h-5 w-5 text-teal-500" />
              <span>Pre-Built Registration & Feedback Forms</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Creates private draft forms with field schemas ready to publish when needed.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {template.formTemplateIds.map((fId) => {
              const fTmpl = FORM_TEMPLATES[fId];
              if (!fTmpl) return null;
              return (
                <div key={fId} className="p-4 rounded-xl border border-border bg-card/60 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-teal-500" />
                    <span className="font-bold text-sm text-foreground">{fTmpl.title}</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">{fTmpl.description}</p>
                  <div className="pt-1 flex items-center gap-1.5 text-muted-foreground">
                    <span className="font-mono text-[11px]">{fTmpl.fields.length} pre-configured fields</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom CTA Banner */}
        <div className="rounded-2xl border border-primary/30 bg-primary/10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-center sm:text-left">
          <div className="space-y-1.5">
            <h3 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
              Ready to organize with {template.name}?
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Pre-fills category, attendee scale, and description. You can review and apply all plan items in your dashboard.
            </p>
          </div>

          <Button size="lg" asChild className="shrink-0 gap-2 shadow-md">
            <Link href={useTemplateUrl}>
              <span>Create Event From Template</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>

      {/* Accessible Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground mt-12">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} EventPlatform. Free ticketing now, online payments coming soon.</p>
          <div className="flex items-center gap-4">
            <Link href="/templates" className="hover:text-foreground">Templates</Link>
            <Link href="/explore" className="hover:text-foreground">Explore</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

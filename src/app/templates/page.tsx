import Link from "next/link";
import { Metadata } from "next";
import { getAllTemplates } from "@/features/templates/registry";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight, Users, CheckSquare, Briefcase, Calendar, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Ready-Made Event Templates | Event Organization Platform",
  description: "Browse curated event templates for weddings, conferences, concerts, birthdays, and webinars with pre-built milestone tasks, vendor checklists, and budgets.",
};

export default function TemplatesPage() {
  const templates = getAllTemplates();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Navigation Header */}
      <header className="border-b border-border bg-card/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-primary to-indigo-500 bg-clip-text text-transparent">
              EventPlatform
            </Link>
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-muted-foreground">
              <Link href="/templates" className="text-foreground transition-colors">
                Templates
              </Link>
              <Link href="/explore" className="hover:text-foreground transition-colors">
                Explore
              </Link>
              <Link href="/#how-it-works" className="hover:text-foreground transition-colors">
                How it works
              </Link>
              <Link href="/#faq" className="hover:text-foreground transition-colors">
                FAQ
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Register</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 py-12 w-full space-y-10">
        {/* Page Hero */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ready-Made Blueprints</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Curated Event Templates
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Kickstart your planning with structured milestone tasks, vendor categories, sample budget allocations, and day-of schedules. Every item is editable and nothing is created without your approval.
          </p>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template) => (
            <Card
              key={template.slug}
              className="border-border/80 bg-card/60 backdrop-blur-xs flex flex-col justify-between hover:border-primary/40 transition-colors shadow-xs"
            >
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[11px] font-mono capitalize">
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
                <CardTitle className="text-xl font-bold tracking-tight text-foreground">
                  {template.name}
                </CardTitle>
                <CardDescription className="text-xs line-clamp-3 leading-relaxed">
                  {template.shortDescription}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 text-xs text-muted-foreground">
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{template.suggestedExpectedAttendees.min}–{template.suggestedExpectedAttendees.max} guests</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{template.tasks.length} milestone tasks</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{template.vendorTypes.length} vendor types</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{template.scheduleSkeleton.length} agenda items</span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-border/60">
                  <span className="text-[11px] font-semibold text-foreground block">Includes:</span>
                  <ul className="space-y-1">
                    {template.whatYouGetSummary.slice(0, 3).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 text-[11px]">
                        <span className="text-primary font-bold">✓</span>
                        <span className="line-clamp-1">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>

              <CardFooter className="pt-2 border-t border-border/60 flex items-center justify-between gap-3">
                <Button variant="outline" size="sm" asChild className="w-full">
                  <Link href={`/templates/${template.slug}`}>
                    <span>View Blueprint</span>
                    <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                  </Link>
                </Button>
                <Button size="sm" asChild className="w-full">
                  <Link href={`/dashboard/events/new?template=${template.slug}`}>
                    <span>Use Template</span>
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </main>

      {/* Simple Accessible Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground mt-12">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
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

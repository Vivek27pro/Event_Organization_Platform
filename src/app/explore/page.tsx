import Link from "next/link";
import { headers } from "next/headers";
import { Metadata } from "next";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { SYSTEM_CATEGORY_DEFINITIONS, SYSTEM_CATEGORY_SLUGS } from "@/features/categories/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Compass,
  Search,
  Calendar,
  MapPin,
  Tag,
  Filter,
  ArrowRight,
  ExternalLink,
  X,
  AlertCircle,
} from "lucide-react";
import { Prisma } from "@prisma/client";

export const metadata: Metadata = {
  title: "Explore Public Events | Event Organization Platform",
  description: "Discover upcoming conferences, workshops, concerts, festivals, and webinars open to the public.",
};

import { validateExplorePagination, sanitizeExploreSearch } from "@/features/explore/eligibility";

interface ExplorePageProps {
  searchParams?: Promise<{
    q?: string;
    category?: string;
    mode?: string;
    free?: string;
    page?: string;
  }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  // IP-based Rate Limiting (in-memory)
  const headerList = await headers();
  const forwardedFor = headerList.get("x-forwarded-for");
  const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";

  const rateLimit = checkRateLimit(`explore:${clientIp}`, 60, 60_000);
  if (!rateLimit.success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full p-6 rounded-2xl border border-destructive/20 bg-destructive/5 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
          <h1 className="text-lg font-bold text-foreground">Too Many Requests</h1>
          <p className="text-xs text-muted-foreground">
            You have made too many browse requests. Please wait a minute and try again.
          </p>
        </div>
      </div>
    );
  }

  const resolvedParams = searchParams ? await searchParams : {};

  // 1. Sanitize Search Query (trim, max 60 chars)
  const q = sanitizeExploreSearch(resolvedParams.q);

  // 2. Validate Category Slug (from real list, ignore unknown)
  const rawCategory = (resolvedParams.category || "").trim().toLowerCase();
  const validCategory = (SYSTEM_CATEGORY_SLUGS as readonly string[]).includes(rawCategory)
    ? rawCategory
    : undefined;

  // 3. Validate Mode (IN_PERSON, ONLINE, HYBRID)
  const rawMode = (resolvedParams.mode || "").trim().toUpperCase();
  const validMode = ["IN_PERSON", "ONLINE", "HYBRID"].includes(rawMode)
    ? (rawMode as "IN_PERSON" | "ONLINE" | "HYBRID")
    : undefined;

  // 4. Free Only Filter
  const freeOnly = resolvedParams.free === "true" || resolvedParams.free === "1";

  // 5. Validate Page (integer, 1 to 200)
  const page = validateExplorePagination(resolvedParams.page);

  const PAGE_SIZE = 12;
  const now = new Date();

  // Construct Prisma WHERE clause for Explore eligibility
  const whereClause: Prisma.EventWhereInput = {
    status: "PUBLISHED",
    visibility: "PUBLIC",
    listedInExplore: true,
    suspendedAt: null,
    OR: [
      { endsAt: { gte: now } },
      { endsAt: null, startsAt: { gte: now } },
    ],
  };

  if (q.length > 0) {
    whereClause.name = {
      contains: q,
      mode: "insensitive",
    };
  }

  if (validCategory) {
    whereClause.category = {
      slug: validCategory,
    };
  }

  if (validMode) {
    whereClause.mode = validMode;
  }

  // Fetch count and events
  const [totalCount, rawEvents] = await Promise.all([
    prisma.event.count({ where: whereClause }),
    prisma.event.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        startsAt: true,
        endsAt: true,
        mode: true,
        venueName: true,
        bannerUrl: true,
        publicSlug: true,
        category: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: {
        startsAt: "asc",
      },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  // Fetch ticket types for all returned events in ONE grouped query (no N+1)
  const eventIds = rawEvents.map((e) => e.id);
  const ticketTypes = eventIds.length > 0
    ? await prisma.ticketType.findMany({
        where: {
          eventId: { in: eventIds },
          isActive: true,
        },
        select: {
          eventId: true,
          pricePaise: true,
          quantityTotal: true,
          _count: {
            select: {
              tickets: { where: { status: { not: "CANCELLED" } } },
            },
          },
        },
      })
    : [];

  // Group ticket info by event
  const ticketsByEvent = new Map<string, typeof ticketTypes>();
  for (const tt of ticketTypes) {
    const list = ticketsByEvent.get(tt.eventId) || [];
    list.push(tt);
    ticketsByEvent.set(tt.eventId, list);
  }

  // Compute pricing and sold out status for each event
  const events = rawEvents
    .map((event) => {
      const tickets = ticketsByEvent.get(event.id) || [];
      const hasTickets = tickets.length > 0;
      const isSoldOut =
        hasTickets && tickets.every((t) => t._count.tickets >= t.quantityTotal);
      const minPrice = hasTickets
        ? Math.min(...tickets.map((t) => t.pricePaise))
        : 0;
      const isFree = !hasTickets || minPrice === 0;
      const priceLabel = isFree
        ? "Free"
        : `From ₹${Math.round(minPrice / 100).toLocaleString("en-IN")}`;

      return {
        ...event,
        priceLabel,
        isFree,
        isSoldOut,
      };
    })
    .filter((event) => {
      if (freeOnly && !event.isFree) return false;
      return true;
    });

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Navigation Header */}
      <header className="border-b border-border bg-card/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-primary to-indigo-500 bg-clip-text text-transparent"
            >
              EventPlatform
            </Link>
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-muted-foreground">
              <Link href="/templates" className="hover:text-foreground transition-colors">
                Templates
              </Link>
              <Link href="/explore" className="text-foreground transition-colors">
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

      <main className="flex-1 max-w-6xl mx-auto px-4 py-10 w-full space-y-8">
        {/* Page Hero */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1 text-xs font-semibold text-primary">
            <Compass className="h-3.5 w-3.5" />
            <span>Public Event Directory</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Explore Events
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Discover verified public conferences, cultural fests, music concerts, and webinars. All listings are opted in by their organizers.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <form
          method="GET"
          action="/explore"
          className="p-4 rounded-2xl border border-border bg-card/60 backdrop-blur-xs space-y-4 shadow-xs"
        >
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Search events by name..."
                maxLength={60}
                className="pl-9 h-10 text-sm"
              />
            </div>

            {/* Category Dropdown */}
            <select
              name="category"
              defaultValue={validCategory || ""}
              className="h-10 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-primary md:w-48"
            >
              <option value="">All Categories</option>
              {SYSTEM_CATEGORY_DEFINITIONS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Event Mode Dropdown */}
            <select
              name="mode"
              defaultValue={validMode || ""}
              className="h-10 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-primary md:w-36"
            >
              <option value="">All Formats</option>
              <option value="IN_PERSON">In Person</option>
              <option value="ONLINE">Online</option>
              <option value="HYBRID">Hybrid</option>
            </select>

            {/* Submit & Reset */}
            <div className="flex items-center gap-2">
              <Button type="submit" size="default" className="gap-1.5 h-10">
                <Search className="h-4 w-4" />
                <span>Search</span>
              </Button>
              {(q || validCategory || validMode || freeOnly) && (
                <Button variant="outline" size="default" asChild className="h-10">
                  <Link href="/explore">
                    <X className="h-4 w-4 mr-1" />
                    <span>Clear</span>
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Quick Filters */}
          <div className="flex items-center gap-4 pt-1 border-t border-border/50 text-xs text-muted-foreground">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                name="free"
                value="true"
                defaultChecked={freeOnly}
                onChange={(e) => {
                  e.currentTarget.form?.submit();
                }}
                className="rounded border-input text-primary focus:ring-primary h-4 w-4"
              />
              <span className="font-medium text-foreground">Free events only</span>
            </label>
            <span className="text-border">|</span>
            <span>
              Showing {events.length} of {totalCount} events
            </span>
          </div>
        </form>

        {/* Events Grid or Empty State */}
        {events.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-border bg-card/40 space-y-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
              <Compass className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h2 className="text-lg font-bold text-foreground">No matching events found</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Try adjusting your search keywords, selecting a different category, or clearing the filters to discover more events.
              </p>
            </div>
            {(q || validCategory || validMode || freeOnly) && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/explore">Reset All Filters</Link>
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const formattedDate = event.startsAt
                ? new Intl.DateTimeFormat("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(event.startsAt))
                : "TBA";

              const isHttpsBanner = Boolean(
                event.bannerUrl && event.bannerUrl.startsWith("https://")
              );

              return (
                <Card
                  key={event.id}
                  className="border-border/80 bg-card/60 backdrop-blur-xs flex flex-col justify-between overflow-hidden hover:border-primary/40 transition-colors shadow-xs group"
                >
                  {/* Banner image (https only, no-referrer) */}
                  <div className="relative h-44 w-full bg-muted/60 overflow-hidden">
                    {isHttpsBanner ? (
                      <img
                        src={event.bannerUrl!}
                        alt={event.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover group-hover:scale-102 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-primary/15 via-muted to-accent/15">
                        <Compass className="h-10 w-10 text-primary/40" />
                      </div>
                    )}

                    {/* Mode and Category Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                      <Badge className="bg-background/90 text-foreground backdrop-blur-sm text-[11px] font-semibold border border-border shadow-xs">
                        {event.category.name}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] font-bold uppercase backdrop-blur-sm ${
                          event.mode === "ONLINE"
                            ? "bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30"
                            : event.mode === "HYBRID"
                            ? "bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30"
                            : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {event.mode.replace("_", " ")}
                      </Badge>
                    </div>

                    {/* Sold out badge */}
                    {event.isSoldOut && (
                      <div className="absolute bottom-3 left-3">
                        <Badge variant="destructive" className="text-[10px] font-bold uppercase shadow-sm">
                          Sold Out
                        </Badge>
                      </div>
                    )}
                  </div>

                  <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h2 className="text-lg font-bold text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                        {event.name}
                      </h2>

                      <div className="space-y-1.5 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="font-medium text-foreground">{formattedDate}</span>
                        </div>

                        {(event.mode === "IN_PERSON" || event.mode === "HYBRID") && event.venueName && (
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="truncate">{event.venueName}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Tickets
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {event.priceLabel}
                        </span>
                      </div>

                      <Button size="sm" asChild className="gap-1.5">
                        <Link href={`/e/${event.publicSlug}`}>
                          <span>View Event</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Pagination Controls (Pages 1 to 200 bounded) */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            {page > 1 && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={{
                    pathname: "/explore",
                    query: {
                      ...(q ? { q } : {}),
                      ...(validCategory ? { category: validCategory } : {}),
                      ...(validMode ? { mode: validMode } : {}),
                      ...(freeOnly ? { free: "true" } : {}),
                      page: (page - 1).toString(),
                    },
                  }}
                >
                  Previous
                </Link>
              </Button>
            )}

            <span className="text-xs text-muted-foreground px-3">
              Page {page} of {totalPages}
            </span>

            {page < totalPages && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={{
                    pathname: "/explore",
                    query: {
                      ...(q ? { q } : {}),
                      ...(validCategory ? { category: validCategory } : {}),
                      ...(validMode ? { mode: validMode } : {}),
                      ...(freeOnly ? { free: "true" } : {}),
                      page: (page + 1).toString(),
                    },
                  }}
                >
                  Next
                </Link>
              </Button>
            )}
          </div>
        )}
      </main>

      {/* Accessible Footer */}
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

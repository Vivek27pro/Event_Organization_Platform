import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { AdminEventsTable, AdminEventRow } from "@/components/admin/admin-events-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { Prisma, EventStatus } from "@prisma/client";

interface AdminEventsPageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    suspended?: string;
    page?: string;
  }>;
}

export default async function AdminEventsPage({ searchParams }: AdminEventsPageProps) {
  await requireAdmin();
  const params = await searchParams;

  const searchQuery = params.q?.trim() || "";
  const statusFilter = params.status || "all";
  const suspendedFilter = params.suspended || "all";
  const currentPage = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const pageSize = 25;

  const where: Prisma.EventWhereInput = {};

  if (searchQuery) {
    where.OR = [
      { name: { contains: searchQuery, mode: "insensitive" } },
      { publicSlug: { contains: searchQuery, mode: "insensitive" } },
    ];
  }

  if (statusFilter !== "all") {
    where.status = statusFilter as EventStatus;
  }

  if (suspendedFilter === "suspended") {
    where.suspendedAt = { not: null };
  } else if (suspendedFilter === "active") {
    where.suspendedAt = null;
  }

  const [totalCount, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        publicSlug: true,
        status: true,
        startsAt: true,
        suspendedAt: true,
        suspendedReason: true,
        category: {
          select: { name: true },
        },
        owner: {
          select: { name: true },
        },
        _count: {
          select: {
            guests: true,
            tickets: true,
            reports: {
              where: { status: "OPEN" },
            },
          },
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const formattedEvents: AdminEventRow[] = events.map((ev) => ({
    id: ev.id,
    name: ev.name,
    publicSlug: ev.publicSlug,
    status: ev.status,
    categoryName: ev.category.name,
    ownerName: ev.owner.name,
    startsAt: ev.startsAt,
    suspendedAt: ev.suspendedAt,
    suspendedReason: ev.suspendedReason,
    guestsCount: ev._count.guests,
    ticketsCount: ev._count.tickets,
    openReportsCount: ev._count.reports,
  }));

  const statusOptions = [
    { id: "all", label: "All Statuses" },
    { id: "PUBLISHED", label: "Published" },
    { id: "DRAFT", label: "Drafts" },
    { id: "COMPLETED", label: "Completed" },
    { id: "CANCELLED", label: "Cancelled" },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Calendar className="h-6 w-6 text-primary" />
            <span>Event Moderation</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review event metadata and aggregate counts. Suspend or unsuspend public events.
          </p>
        </div>
        <div className="text-xs text-muted-foreground bg-muted/40 py-1.5 px-3 rounded-md border border-border w-fit">
          Showing <span className="font-semibold text-foreground">{events.length}</span> of{" "}
          <span className="font-semibold text-foreground">{totalCount}</span> total events
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <form method="GET" className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={searchQuery}
            placeholder="Search by event name or slug..."
            className="pl-9 text-sm h-10"
            aria-label="Search events"
          />
          {statusFilter !== "all" && (
            <input type="hidden" name="status" value={statusFilter} />
          )}
          {suspendedFilter !== "all" && (
            <input type="hidden" name="suspended" value={suspendedFilter} />
          )}
        </form>

        {/* Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {statusOptions.map((opt) => {
            const isActive = statusFilter === opt.id;
            return (
              <Link
                key={opt.id}
                href={`/admin/events?status=${opt.id}${suspendedFilter !== "all" ? `&suspended=${suspendedFilter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
                className={`text-xs px-3 py-2 rounded-lg font-medium transition-colors whitespace-nowrap min-h-[40px] flex items-center ${
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}

          <Link
            href={`/admin/events?suspended=${suspendedFilter === "suspended" ? "all" : "suspended"}${statusFilter !== "all" ? `&status=${statusFilter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
            className={`text-xs px-3 py-2 rounded-lg font-medium transition-colors whitespace-nowrap min-h-[40px] flex items-center ml-1 border ${
              suspendedFilter === "suspended"
                ? "bg-destructive text-destructive-foreground border-destructive"
                : "border-border text-muted-foreground hover:bg-muted"
            }`}
          >
            Suspended Only
          </Link>
        </div>
      </div>

      {/* Events Table / Cards */}
      {formattedEvents.length === 0 ? (
        <div className="h-64 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
          <Calendar className="h-10 w-10 mb-3 opacity-30" />
          <p className="text-base font-semibold text-foreground">No events found</p>
          <p className="text-xs max-w-sm mt-1">
            {searchQuery
              ? `No events matching "${searchQuery}". Try adjusting your keywords.`
              : "No events match the selected status or filter."}
          </p>
          {(searchQuery || statusFilter !== "all" || suspendedFilter !== "all") && (
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/admin/events">Reset search and filters</Link>
            </Button>
          )}
        </div>
      ) : (
        <AdminEventsTable events={formattedEvents} />
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <div className="text-xs text-muted-foreground">
            Page <span className="font-medium text-foreground">{currentPage}</span> of{" "}
            <span className="font-medium text-foreground">{totalPages}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              asChild={currentPage > 1}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {currentPage > 1 ? (
                <Link
                  href={`/admin/events?page=${currentPage - 1}${statusFilter !== "all" ? `&status=${statusFilter}` : ""}${suspendedFilter !== "all" ? `&suspended=${suspendedFilter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Link>
              ) : (
                <span className="flex items-center">
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </span>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              asChild={currentPage < totalPages}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {currentPage < totalPages ? (
                <Link
                  href={`/admin/events?page=${currentPage + 1}${statusFilter !== "all" ? `&status=${statusFilter}` : ""}${suspendedFilter !== "all" ? `&suspended=${suspendedFilter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Link>
              ) : (
                <span className="flex items-center">
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </span>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

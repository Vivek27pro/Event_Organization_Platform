import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { AdminReportsView, AdminReportRow } from "@/components/admin/admin-reports-view";
import { Button } from "@/components/ui/button";
import { Flag, ChevronLeft, ChevronRight } from "lucide-react";
import { ReportStatus } from "@prisma/client";

interface AdminReportsPageProps {
  searchParams: Promise<{
    status?: string;
    page?: string;
  }>;
}

export default async function AdminReportsPage({ searchParams }: AdminReportsPageProps) {
  await requireAdmin();
  const params = await searchParams;

  const statusFilter = params.status || "OPEN";
  const currentPage = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const pageSize = 25;

  const where = statusFilter === "ALL" ? {} : { status: statusFilter as ReportStatus };

  const [totalCount, reports] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
      include: {
        event: {
          select: {
            id: true,
            name: true,
            publicSlug: true,
            suspendedAt: true,
          },
        },
        reviewedBy: {
          select: {
            name: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const formattedReports: AdminReportRow[] = reports.map((r) => ({
    id: r.id,
    eventId: r.eventId,
    eventName: r.event.name,
    eventPublicSlug: r.event.publicSlug,
    eventSuspended: Boolean(r.event.suspendedAt),
    reasonCategory: r.reasonCategory,
    details: r.details,
    status: r.status,
    reviewedByName: r.reviewedBy?.name || null,
    reviewedAt: r.reviewedAt,
    createdAt: r.createdAt,
  }));

  const tabs = [
    { id: "OPEN", label: "Open Reports" },
    { id: "REVIEWED", label: "Reviewed" },
    { id: "ACTION_TAKEN", label: "Action Taken" },
    { id: "DISMISSED", label: "Dismissed" },
    { id: "ALL", label: "All Reports" },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Flag className="h-6 w-6 text-destructive" />
            <span>Community Trust & Safety Reports</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review event flags submitted by visitors and take administrative action.
          </p>
        </div>
        <div className="text-xs text-muted-foreground bg-muted/40 py-1.5 px-3 rounded-md border border-border w-fit">
          Showing <span className="font-semibold text-foreground">{reports.length}</span> of{" "}
          <span className="font-semibold text-foreground">{totalCount}</span> reports
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
        {tabs.map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <Link
              key={tab.id}
              href={`/admin/reports?status=${tab.id}`}
              className={`text-xs px-3 py-2 rounded-lg font-medium transition-colors whitespace-nowrap min-h-[40px] flex items-center ${
                isActive
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
              role="tab"
              aria-selected={isActive}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Reports List */}
      {formattedReports.length === 0 ? (
        <div className="h-64 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
          <Flag className="h-10 w-10 mb-3 opacity-30 text-emerald-500" />
          <p className="text-base font-semibold text-foreground">No reports found</p>
          <p className="text-xs max-w-sm mt-1">
            {statusFilter === "OPEN"
              ? "All clear! There are no unresolved moderation reports."
              : `No reports found under status "${statusFilter}".`}
          </p>
        </div>
      ) : (
        <AdminReportsView reports={formattedReports} />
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
                <Link href={`/admin/reports?page=${currentPage - 1}&status=${statusFilter}`}>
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
                <Link href={`/admin/reports?page=${currentPage + 1}&status=${statusFilter}`}>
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

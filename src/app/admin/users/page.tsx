import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { AdminUsersTable, AdminUserRow } from "@/components/admin/admin-users-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { Prisma } from "@prisma/client";

interface AdminUsersPageProps {
  searchParams: Promise<{
    q?: string;
    filter?: string;
    page?: string;
  }>;
}

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const admin = await requireAdmin();
  const params = await searchParams;

  const searchQuery = params.q?.trim() || "";
  const filter = params.filter || "all";
  const currentPage = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const pageSize = 25;

  // Build Prisma where clause
  const where: Prisma.UserWhereInput = {};

  if (searchQuery) {
    where.OR = [
      { name: { contains: searchQuery, mode: "insensitive" } },
      { email: { contains: searchQuery, mode: "insensitive" } },
    ];
  }

  if (filter === "disabled") {
    where.disabledAt = { not: null };
  } else if (filter === "admins") {
    where.globalRole = "ADMIN";
  } else if (filter === "unverified") {
    where.emailVerifiedAt = null;
  }

  const [totalCount, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        globalRole: true,
        emailVerifiedAt: true,
        disabledAt: true,
        disabledReason: true,
        createdAt: true,
        _count: {
          select: { ownedEvents: true },
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const formattedUsers: AdminUserRow[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    globalRole: u.globalRole,
    emailVerifiedAt: u.emailVerifiedAt,
    disabledAt: u.disabledAt,
    disabledReason: u.disabledReason,
    createdAt: u.createdAt,
    eventsCount: u._count.ownedEvents,
  }));

  const filterTabs = [
    { id: "all", label: "All Users" },
    { id: "disabled", label: "Disabled" },
    { id: "admins", label: "Admins" },
    { id: "unverified", label: "Unverified" },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            <span>User Management</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse account metadata, search directory, and manage account suspensions.
          </p>
        </div>
        <div className="text-xs text-muted-foreground bg-muted/40 py-1.5 px-3 rounded-md border border-border w-fit">
          Showing <span className="font-semibold text-foreground">{users.length}</span> of{" "}
          <span className="font-semibold text-foreground">{totalCount}</span> total users
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Bar */}
        <form method="GET" className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={searchQuery}
            placeholder="Search by name or email..."
            className="pl-9 text-sm h-10"
            aria-label="Search users"
          />
          {filter !== "all" && (
            <input type="hidden" name="filter" value={filter} />
          )}
        </form>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0" role="tablist" aria-label="User status filter">
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <Link
                key={tab.id}
                href={`/admin/users?filter=${tab.id}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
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
      </div>

      {/* Users Content */}
      {formattedUsers.length === 0 ? (
        <div className="h-64 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
          <Users className="h-10 w-10 mb-3 opacity-30" />
          <p className="text-base font-semibold text-foreground">No users found</p>
          <p className="text-xs max-w-sm mt-1">
            {searchQuery
              ? `No user accounts matching "${searchQuery}". Try adjusting your keywords.`
              : "No user accounts match the selected filter."}
          </p>
          {(searchQuery || filter !== "all") && (
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/admin/users">Reset search and filters</Link>
            </Button>
          )}
        </div>
      ) : (
        <AdminUsersTable users={formattedUsers} currentAdminId={admin.id} />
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
                  href={`/admin/users?page=${currentPage - 1}${filter !== "all" ? `&filter=${filter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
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
                  href={`/admin/users?page=${currentPage + 1}${filter !== "all" ? `&filter=${filter}` : ""}${searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""}`}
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

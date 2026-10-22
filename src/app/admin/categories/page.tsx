import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { AdminCategoriesView, AdminCategoryRow } from "@/components/admin/admin-categories-view";
import { Tag } from "lucide-react";

export default async function AdminCategoriesPage() {
  await requireAdmin();

  const categories = await prisma.eventCategory.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: {
      createdBy: {
        select: { name: true },
      },
      _count: {
        select: { events: true },
      },
    },
  });

  const formattedCategories: AdminCategoryRow[] = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    isSystem: cat.isSystem,
    isHidden: cat.isHidden,
    eventsCount: cat._count.events,
    creatorName: cat.createdBy?.name || null,
    createdAt: cat.createdAt,
  }));

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl w-full">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Tag className="h-6 w-6 text-primary" />
          <span>Category Management</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure system and custom event categories, manage taxonomy, and control wizard visibility.
        </p>
      </div>

      <AdminCategoriesView categories={formattedCategories} />
    </div>
  );
}

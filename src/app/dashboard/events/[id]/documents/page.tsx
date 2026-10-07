import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { DocumentsView } from "@/components/documents/documents-view";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Documents & Files | Event Platform",
  description: "Securely upload, manage, and download contracts, invoices, and event plans.",
};

interface DocumentsPageProps {
  params: Promise<{ id: string }>;
}

export default async function DocumentsPage({ params }: DocumentsPageProps) {
  const { id: eventId } = await params;
  const user = await requireUser();

  let eventMemberData;
  try {
    eventMemberData = await requireEventMember(eventId, user.id);
  } catch {
    notFound();
  }

  const { event, role } = eventMemberData;

  // Permissions check: OWNER, MANAGER, and FINANCE are allowed
  const canViewDocuments = can(user, "document:read", event);
  if (!canViewDocuments) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          Event documents, contracts, and invoices are restricted to Event Owners, Managers, and Finance roles.
        </p>
        <div className="pt-2">
          <Button asChild variant="outline">
            <Link href={`/dashboard/events/${eventId}`}>Return to Overview</Link>
          </Button>
        </div>
      </div>
    );
  }

  // FINANCE role is strictly scoped to CONTRACT, INVOICE, and AGREEMENT
  const isFinance = role === "FINANCE";
  const categoryFilter = isFinance
    ? { in: ["CONTRACT", "INVOICE", "AGREEMENT"] as Array<"CONTRACT" | "INVOICE" | "AGREEMENT"> }
    : undefined;

  const documents = await prisma.document.findMany({
    where: {
      eventId,
      ...(categoryFilter ? { category: categoryFilter } : {}),
    },
    include: {
      vendor: {
        select: {
          id: true,
          name: true,
        },
      },
      uploadedBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const canViewVendors = can(user, "vendor:read", event);
  const vendors = canViewVendors
    ? await prisma.vendor.findMany({
        where: { eventId },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  const storageAggregate = await prisma.document.aggregate({
    where: { eventId },
    _sum: { sizeBytes: true },
  });
  const totalStorageBytes = storageAggregate._sum.sizeBytes ?? 0;

  const canManage = role === "OWNER" || role === "MANAGER";
  const canUpload = role === "OWNER" || role === "MANAGER" || role === "FINANCE";

  return (
    <div className="space-y-6">
      <DocumentsView
        eventId={eventId}
        initialDocuments={documents}
        vendors={vendors}
        canManage={canManage}
        canUpload={canUpload}
        canViewVendors={canViewVendors}
        userRole={role}
        totalStorageBytes={totalStorageBytes}
      />
    </div>
  );
}

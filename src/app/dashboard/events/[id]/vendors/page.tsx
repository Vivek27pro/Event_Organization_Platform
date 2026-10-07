import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { VendorsView } from "@/components/vendors/vendors-view";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Vendors & Partners | Event Platform",
  description: "Manage vendors, service providers, costs, and payment schedules.",
};

interface VendorsPageProps {
  params: Promise<{ id: string }>;
}

export default async function VendorsPage({ params }: VendorsPageProps) {
  const { id: eventId } = await params;
  const user = await requireUser();

  let eventMemberData;
  try {
    eventMemberData = await requireEventMember(eventId, user.id);
  } catch {
    notFound();
  }

  const { event } = eventMemberData;

  // Role permissions check
  const canViewVendors = can(user, "vendor:read", event);
  const canManageVendors = can(user, "vendor:create", event);
  const canViewDocuments = can(user, "document:read", event);

  if (!canViewVendors) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          Vendor contracts, costs, and partner details are restricted to Event Owners, Managers, and Finance roles.
        </p>
        <div className="pt-2">
          <Button asChild variant="outline">
            <Link href={`/dashboard/events/${eventId}`}>Return to Overview</Link>
          </Button>
        </div>
      </div>
    );
  }

  const vendors = await prisma.vendor.findMany({
    where: { eventId },
    include: {
      _count: {
        select: { documents: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <VendorsView
        eventId={eventId}
        initialVendors={vendors}
        canManage={canManageVendors}
        canViewDocuments={canViewDocuments}
      />
    </div>
  );
}

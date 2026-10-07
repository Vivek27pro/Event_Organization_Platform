import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { GuestsView } from "@/components/guests/guests-view";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Guests & RSVPs | Event Platform",
  description: "Manage guest list, invitations, RSVPs and attendance.",
};

interface GuestsPageProps {
  params: Promise<{ id: string }>;
}

export default async function GuestsPage({ params }: GuestsPageProps) {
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
  const canViewGuests = can(user, "guest:read", event);
  const canManageGuests = can(user, "guest:create", event);

  if (!canViewGuests) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          Detailed guest lists and attendee contact information are restricted to Event Owners, Managers, and Guest Managers.
        </p>
        <div className="pt-2">
          <Button asChild variant="outline">
            <Link href={`/dashboard/events/${eventId}`}>Return to Overview</Link>
          </Button>
        </div>
      </div>
    );
  }

  const guests = await prisma.guest.findMany({
    where: { eventId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      partySize: true,
      status: true,
      notes: true,
      invitedAt: true,
      respondedAt: true,
      attendedAt: true,
      source: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <GuestsView
        eventId={eventId}
        initialGuests={guests}
        canManage={canManageGuests}
      />
    </div>
  );
}

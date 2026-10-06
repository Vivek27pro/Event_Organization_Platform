import Link from "next/link";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { EventsList } from "./events-list";
import { Calendar, Plus } from "lucide-react";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

export default async function EventsPage() {
  const sessionUser = await requireUser();

  const events = await prisma.event.findMany({
    where: {
      ownerId: sessionUser.id,
    },
    include: {
      category: {
        select: { name: true },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  const serializedEvents = events.map((ev) => ({
    id: ev.id,
    name: ev.name,
    description: ev.description,
    status: ev.status,
    mode: ev.mode,
    startsAt: ev.startsAt ? ev.startsAt.toISOString() : null,
    venueName: ev.venueName,
    address: ev.address,
    totalBudgetPaise: ev.totalBudgetPaise,
    category: {
      name: ev.category.name,
    },
    createdAt: ev.createdAt.toISOString(),
    updatedAt: ev.updatedAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="events" />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">My Events</h1>
          </div>

          <Button asChild size="sm">
            <Link href="/dashboard/events/new">
              <Plus className="h-4 w-4 mr-1.5" />
              New Event
            </Link>
          </Button>
        </header>

        <div className="p-6 md:p-8 max-w-6xl space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Your Organized Events</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Create, edit, and publish your events from this control list.
            </p>
          </div>

          <EventsList events={serializedEvents} />
        </div>
      </main>
    </div>
  );
}

import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { BudgetView } from "@/components/budget/budget-view";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Budget & Expenses | Event Platform",
  description: "Track event budget, category allocations, vendor commitments, and expenses.",
};

interface BudgetPageProps {
  params: Promise<{ id: string }>;
}

export default async function BudgetPage({ params }: BudgetPageProps) {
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
  const canViewBudget = can(user, "budget:read", event);
  const canManageBudget = can(user, "budget:update", event);

  if (!canViewBudget) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          Financial data, budget allocation, and expense records are restricted to Event Owners, Managers, and Finance roles.
        </p>
        <div className="pt-2">
          <Button asChild variant="outline">
            <Link href={`/dashboard/events/${eventId}`}>Return to Overview</Link>
          </Button>
        </div>
      </div>
    );
  }

  const [budgetPlans, vendors, expenses] = await Promise.all([
    prisma.budgetPlan.findMany({
      where: { eventId },
    }),
    prisma.vendor.findMany({
      where: { eventId },
      select: {
        id: true,
        name: true,
        costPaise: true,
        paidPaise: true,
        status: true,
        budgetCategory: true,
      },
    }),
    prisma.expense.findMany({
      where: { eventId },
      orderBy: { spentOn: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <BudgetView
        eventId={eventId}
        totalBudgetPaise={event.totalBudgetPaise}
        budgetPlans={budgetPlans}
        vendors={vendors}
        expenses={expenses}
        canManage={canManageBudget}
      />
    </div>
  );
}

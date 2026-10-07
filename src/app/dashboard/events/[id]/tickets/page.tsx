import { notFound } from "next/navigation";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { TicketsView, TicketTypeWithStats, OrderRowData } from "@/components/tickets/tickets-view";

interface TicketsPageProps {
  params: Promise<{ id: string }>;
}

export default async function TicketsPage({ params }: TicketsPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event: basicEvent } = eventData;

  // Strict permission check: OWNER, MANAGER, FINANCE, GUEST_MANAGER
  if (!can(sessionUser, "ticket:read", basicEvent)) {
    notFound();
  }

  const canManageTickets = can(sessionUser, "ticket:create", basicEvent);

  // Fetch event details
  const event = await prisma.event.findUnique({
    where: { id: basicEvent.id },
    select: {
      id: true,
      name: true,
      paymentType: true,
      maxCapacity: true,
    },
  });

  if (!event) {
    notFound();
  }

  // Fetch ticket types with sold count and order items count
  const rawTicketTypes = await prisma.ticketType.findMany({
    where: { eventId: event.id },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: {
        select: {
          tickets: { where: { status: { not: "CANCELLED" } } },
          orderItems: true,
        },
      },
    },
  });

  const ticketTypes: TicketTypeWithStats[] = rawTicketTypes.map((tt) => ({
    id: tt.id,
    name: tt.name,
    description: tt.description,
    pricePaise: tt.pricePaise,
    quantityTotal: tt.quantityTotal,
    maxPerOrder: tt.maxPerOrder,
    saleStartsAt: tt.saleStartsAt ? tt.saleStartsAt.toISOString() : null,
    saleEndsAt: tt.saleEndsAt ? tt.saleEndsAt.toISOString() : null,
    benefits: tt.benefits,
    isActive: tt.isActive,
    soldCount: tt._count.tickets,
    ordersCount: tt._count.orderItems,
  }));

  // Fetch orders
  const rawOrders = await prisma.order.findMany({
    where: { eventId: event.id },
    orderBy: { createdAt: "desc" },
    include: {
      orderItems: {
        include: {
          ticketType: { select: { id: true, name: true } },
        },
      },
      _count: {
        select: { tickets: true },
      },
    },
    take: 200,
  });

  const orders: OrderRowData[] = rawOrders.map((order) => {
    const itemsSummary = order.orderItems
      .map((item) => `${item.quantity}x ${item.ticketType?.name || "Ticket"}`)
      .join(", ") || `${order._count.tickets} tickets`;

    const ticketTypeIds = order.orderItems.map((item) => item.ticketTypeId);

    return {
      id: order.id,
      buyerName: order.buyerName,
      buyerEmail: order.buyerEmail,
      buyerPhone: order.buyerPhone,
      status: order.status,
      totalPaise: order.totalPaise,
      createdAt: order.createdAt.toISOString(),
      ticketsCount: order._count.tickets,
      itemsSummary,
      ticketTypeIds,
    };
  });

  return (
    <div className="space-y-6 max-w-6xl">
      <TicketsView
        eventId={event.id}
        eventName={event.name}
        paymentType={event.paymentType}
        maxCapacity={event.maxCapacity}
        canManageTickets={canManageTickets}
        ticketTypes={ticketTypes}
        orders={orders}
      />
    </div>
  );
}

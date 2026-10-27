import { prisma } from "../src/lib/db";
import { storage } from "../src/lib/storage";

export async function resetDemoData() {
  if (process.env.NODE_ENV === "production") {
    console.error("FATAL: scripts/reset-demo.ts is strictly forbidden in production!");
    process.exit(1);
  }

  console.log("🧹 Starting demo data cleanup...");

  // 1. Identify Demo Users (strictly ending with @demo.example)
  const demoUsers = await prisma.user.findMany({
    where: {
      email: {
        endsWith: "@demo.example",
      },
    },
    select: { id: true, email: true },
  });

  const demoUserIds = demoUsers.map((u) => u.id);

  if (demoUserIds.length === 0) {
    console.log("No demo users found with email ending in @demo.example. Nothing to reset.");
    return { usersDeleted: 0, eventsDeleted: 0 };
  }

  // 2. Identify Demo Events
  const demoEvents = await prisma.event.findMany({
    where: {
      OR: [
        { ownerId: { in: demoUserIds } },
        { publicSlug: { startsWith: "demo-" } },
        { name: { startsWith: "Demo:" } },
      ],
    },
    include: {
      owner: { select: { id: true, email: true } },
      documents: { select: { id: true, storageKey: true } },
    },
  });

  // Strict Safety Guard: ensure no normal user's event is touched
  for (const ev of demoEvents) {
    if (!ev.owner.email.endsWith("@demo.example")) {
      console.error(
        `FATAL SAFETY VIOLATION: Event "${ev.name}" (${ev.id}) is owned by non-demo user "${ev.owner.email}". Aborting reset!`
      );
      throw new Error(`Aborted: Refusing to delete non-demo event or data.`);
    }
  }

  // 3. Clean up physical files from storage for demo events
  for (const ev of demoEvents) {
    for (const doc of ev.documents) {
      try {
        await storage.delete(doc.storageKey);
      } catch (err) {
        console.warn(`Could not delete storage key ${doc.storageKey}:`, err);
      }
    }
  }

  // 4. Delete orders, tickets, and items before deleting events due to Restrict constraint on TicketType
  const eventIds = demoEvents.map((e) => e.id);
  let eventsDeleted = 0;
  if (eventIds.length > 0) {
    await prisma.ticket.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.orderItem.deleteMany({ where: { order: { eventId: { in: eventIds } } } });
    await prisma.order.deleteMany({ where: { eventId: { in: eventIds } } });

    const res = await prisma.event.deleteMany({
      where: { id: { in: eventIds } },
    });
    eventsDeleted = res.count;
  }

  // 5. Delete demo user notifications and nudge dismissals
  await prisma.notification.deleteMany({
    where: { userId: { in: demoUserIds } },
  });

  await prisma.nudgeDismissal.deleteMany({
    where: { userId: { in: demoUserIds } },
  });

  // 6. Delete Demo Users
  const userDeleteRes = await prisma.user.deleteMany({
    where: { id: { in: demoUserIds } },
  });

  console.log("==========================================================");
  console.log("   ✅ DEMO DATA RESET COMPLETED");
  console.log("==========================================================");
  console.log(`Demo Users Deleted : ${userDeleteRes.count}`);
  console.log(`Demo Events Deleted: ${eventsDeleted}`);
  console.log("==========================================================");

  return {
    usersDeleted: userDeleteRes.count,
    eventsDeleted,
  };
}

if (process.argv[1]?.endsWith("reset-demo.ts")) {
  resetDemoData()
    .catch((err) => {
      console.error("Demo reset failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";
import {
  EventRole,
  EventStatus,
  EventVisibility,
  EventMode,
  TaskPriority,
  TaskStatus,
  GuestStatus,
  GuestSource,
  VendorServiceType,
  VendorStatus,
  BudgetCategory,
  FormStatus,
  FormFieldType,
  OrderStatus,
  TicketStatus,
  NotificationType,
} from "@prisma/client";

export function generateRandomPassword(): string {
  // Generates 16 random characters with letters, numbers, and symbols
  const raw = crypto.randomBytes(12).toString("base64");
  return `Demo!${raw.replace(/[/+=]/g, "x")}9`;
}

export async function seedDemoData() {
  if (process.env.NODE_ENV === "production") {
    console.error("FATAL: scripts/seed-demo.ts is strictly forbidden in production!");
    process.exit(1);
  }

  console.log("🌱 Starting safe demo data seed...");

  // Generate distinct random passwords per run
  const organizerPassword = generateRandomPassword();
  const financePassword = generateRandomPassword();
  const volunteerPassword = generateRandomPassword();

  const organizerHash = await bcrypt.hash(organizerPassword, 10);
  const financeHash = await bcrypt.hash(financePassword, 10);
  const volunteerHash = await bcrypt.hash(volunteerPassword, 10);

  // 1. Create or update Demo Users
  const organizer = await prisma.user.upsert({
    where: { email: "organizer@demo.example" },
    update: {
      passwordHash: organizerHash,
      emailVerifiedAt: new Date(),
    },
    create: {
      email: "organizer@demo.example",
      name: "Demo Organizer",
      passwordHash: organizerHash,
      globalRole: "USER",
      intendedUse: "ORGANIZE",
      emailVerifiedAt: new Date(),
    },
  });

  const finance = await prisma.user.upsert({
    where: { email: "finance@demo.example" },
    update: {
      passwordHash: financeHash,
      emailVerifiedAt: new Date(),
    },
    create: {
      email: "finance@demo.example",
      name: "Demo Finance Member",
      passwordHash: financeHash,
      globalRole: "USER",
      intendedUse: "ORGANIZE",
      emailVerifiedAt: new Date(),
    },
  });

  const volunteer = await prisma.user.upsert({
    where: { email: "volunteer@demo.example" },
    update: {
      passwordHash: volunteerHash,
      emailVerifiedAt: new Date(),
    },
    create: {
      email: "volunteer@demo.example",
      name: "Demo Volunteer",
      passwordHash: volunteerHash,
      globalRole: "USER",
      intendedUse: "ATTEND",
      emailVerifiedAt: new Date(),
    },
  });

  // Ensure system categories exist
  const weddingCat = await prisma.eventCategory.upsert({
    where: { slug: "wedding" },
    update: {},
    create: { name: "Wedding", slug: "wedding", isSystem: true },
  });

  const corporateCat = await prisma.eventCategory.upsert({
    where: { slug: "conference" },
    update: {},
    create: { name: "Conference", slug: "conference", isSystem: true },
  });

  const birthdayCat = await prisma.eventCategory.upsert({
    where: { slug: "birthday" },
    update: {},
    create: { name: "Birthday", slug: "birthday", isSystem: true },
  });

  const now = new Date();

  // 2. Demo Event 1: Wedding (Private/Draft-like, In-Person)
  const weddingStartsAt = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);
  const weddingEndsAt = new Date(weddingStartsAt.getTime() + 8 * 60 * 60 * 1000);

  const weddingEvent = await prisma.event.upsert({
    where: { publicSlug: "demo-royal-palace-wedding" },
    update: {
      name: "Demo: Royal Palace Wedding",
      description: "A celebration of love and union at the Grand Ballroom with dinner, dancing, and music.",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      listedInExplore: false, // NOT listed in explore
      startsAt: weddingStartsAt,
      endsAt: weddingEndsAt,
      venueName: "The Grand Regal Palace",
      address: "100 Palace Road, Heritage District",
      expectedAttendees: 200,
    },
    create: {
      name: "Demo: Royal Palace Wedding",
      description: "A celebration of love and union at the Grand Ballroom with dinner, dancing, and music.",
      publicSlug: "demo-royal-palace-wedding",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      mode: EventMode.IN_PERSON,
      listedInExplore: false,
      startsAt: weddingStartsAt,
      endsAt: weddingEndsAt,
      venueName: "The Grand Regal Palace",
      address: "100 Palace Road, Heritage District",
      expectedAttendees: 200,
      totalBudgetPaise: 150000000, // 15,00,000 INR
      ownerId: organizer.id,
      categoryId: weddingCat.id,
    },
  });

  // 3. Demo Event 2: Corporate Tech Summit (PUBLISHED, PUBLIC, listedInExplore: true -> Shows in /explore)
  const summitStartsAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const summitEndsAt = new Date(summitStartsAt.getTime() + 10 * 60 * 60 * 1000);

  const summitEvent = await prisma.event.upsert({
    where: { publicSlug: "demo-global-tech-summit" },
    update: {
      name: "Demo: Global Tech Innovation Summit",
      description: "Explore the future of generative intelligence, distributed cloud systems, and platform engineering with industry luminaries.",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      listedInExplore: true, // LISTED IN EXPLORE
      startsAt: summitStartsAt,
      endsAt: summitEndsAt,
      venueName: "Metropolitan Convention Center",
      address: "742 Innovation Blvd, Tech Corridor",
      expectedAttendees: 500,
    },
    create: {
      name: "Demo: Global Tech Innovation Summit",
      description: "Explore the future of generative intelligence, distributed cloud systems, and platform engineering with industry luminaries.",
      publicSlug: "demo-global-tech-summit",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      mode: EventMode.HYBRID,
      listedInExplore: true,
      startsAt: summitStartsAt,
      endsAt: summitEndsAt,
      venueName: "Metropolitan Convention Center",
      address: "742 Innovation Blvd, Tech Corridor",
      expectedAttendees: 500,
      totalBudgetPaise: 80000000,
      ownerId: organizer.id,
      categoryId: corporateCat.id,
    },
  });

  // 4. Demo Event 3: 30th Birthday Party (In-Person, upcoming)
  const birthdayStartsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const birthdayEndsAt = new Date(birthdayStartsAt.getTime() + 5 * 60 * 60 * 1000);

  const birthdayEvent = await prisma.event.upsert({
    where: { publicSlug: "demo-milestone-30th-birthday" },
    update: {
      name: "Demo: Milestone 30th Birthday Celebration",
      description: "Join us for rooftop refreshments, games, and music celebrating three decades of fun.",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      listedInExplore: false,
      startsAt: birthdayStartsAt,
      endsAt: birthdayEndsAt,
      venueName: "Skyline Terrace Lounge",
      address: "42 Panorama Way, Downtown",
      expectedAttendees: 60,
    },
    create: {
      name: "Demo: Milestone 30th Birthday Celebration",
      description: "Join us for rooftop refreshments, games, and music celebrating three decades of fun.",
      publicSlug: "demo-milestone-30th-birthday",
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      mode: EventMode.IN_PERSON,
      listedInExplore: false,
      startsAt: birthdayStartsAt,
      endsAt: birthdayEndsAt,
      venueName: "Skyline Terrace Lounge",
      address: "42 Panorama Way, Downtown",
      expectedAttendees: 60,
      totalBudgetPaise: 20000000,
      ownerId: organizer.id,
      categoryId: birthdayCat.id,
    },
  });

  const allDemoEvents = [weddingEvent, summitEvent, birthdayEvent];

  for (const ev of allDemoEvents) {
    // Event Members
    await prisma.eventMember.upsert({
      where: { eventId_userId: { eventId: ev.id, userId: organizer.id } },
      update: { role: EventRole.OWNER },
      create: { eventId: ev.id, userId: organizer.id, role: EventRole.OWNER },
    });

    await prisma.eventMember.upsert({
      where: { eventId_userId: { eventId: ev.id, userId: finance.id } },
      update: { role: EventRole.FINANCE },
      create: { eventId: ev.id, userId: finance.id, role: EventRole.FINANCE },
    });

    await prisma.eventMember.upsert({
      where: { eventId_userId: { eventId: ev.id, userId: volunteer.id } },
      update: { role: EventRole.VOLUNTEER },
      create: { eventId: ev.id, userId: volunteer.id, role: EventRole.VOLUNTEER },
    });
  }

  // Populate Event 2 (Summit): Complete realistic data
  // Tasks (some overdue, some completed, some in progress)
  await prisma.task.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.task.createMany({
    data: [
      {
        eventId: summitEvent.id,
        title: "Confirm Keynote Speaker AV Requirements",
        description: "Verify microphone, stage clicker, and screen resolution with AV team.",
        priority: TaskPriority.HIGH,
        status: TaskStatus.COMPLETED,
        deadline: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), // Completed in past
        createdById: organizer.id,
        assigneeId: organizer.id,
      },
      {
        eventId: summitEvent.id,
        title: "Finalize Lunch Catering Order and Dietary Matrix",
        description: "Submit final headcount and allergy specifics to the convention caterer.",
        priority: TaskPriority.HIGH,
        status: TaskStatus.TODO,
        deadline: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000), // OVERDUE
        createdById: organizer.id,
        assigneeId: finance.id,
      },
      {
        eventId: summitEvent.id,
        title: "Print Attendee Badges and Sponsor Signage",
        description: "Deliver digital proofs to quick print shop for pick up.",
        priority: TaskPriority.MEDIUM,
        status: TaskStatus.IN_PROGRESS,
        deadline: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        createdById: organizer.id,
        assigneeId: volunteer.id,
      },
      {
        eventId: summitEvent.id,
        title: "Brief Volunteer Check-in Team on QR Scanning",
        description: "Test handheld scanners with sample tickets and explain walk-in workflow.",
        priority: TaskPriority.LOW,
        status: TaskStatus.TODO,
        deadline: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        createdById: organizer.id,
        assigneeId: volunteer.id,
      },
    ],
  });

  // Schedule items
  await prisma.scheduleItem.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.scheduleItem.createMany({
    data: [
      {
        eventId: summitEvent.id,
        title: "Registration & Morning Networking Coffee",
        description: "Pick up badges and welcome kits at the front lobby.",
        startsAt: new Date(summitStartsAt.getTime()),
        endsAt: new Date(summitStartsAt.getTime() + 60 * 60 * 1000),
        createdById: organizer.id,
      },
      {
        eventId: summitEvent.id,
        title: "Keynote: Next Frontiers in Platform Architecture",
        description: "Opening keynote in Grand Auditorium A.",
        startsAt: new Date(summitStartsAt.getTime() + 60 * 60 * 1000),
        endsAt: new Date(summitStartsAt.getTime() + 120 * 60 * 1000),
        createdById: organizer.id,
      },
      {
        eventId: summitEvent.id,
        title: "Networking Lunch & Exhibition Showcase",
        description: "Buffet lunch served in Hall B alongside partner demo booths.",
        startsAt: new Date(summitStartsAt.getTime() + 180 * 60 * 1000),
        endsAt: new Date(summitStartsAt.getTime() + 240 * 60 * 1000),
        createdById: organizer.id,
      },
    ],
  });

  // Vendors
  await prisma.vendor.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.vendor.createMany({
    data: [
      {
        eventId: summitEvent.id,
        name: "ProAV Systems & Live Streaming",
        serviceType: VendorServiceType.EQUIPMENT,
        status: VendorStatus.CONFIRMED,
        contactName: "Alex Vance",
        email: "contact@proav.demo.example",
        costPaise: 18000000,
        paidPaise: 9000000,
        paymentDueDate: new Date(summitStartsAt.getTime() - 3 * 24 * 60 * 60 * 1000),
      },
      {
        eventId: summitEvent.id,
        name: "Metropolitan Gourmet Hospitality",
        serviceType: VendorServiceType.CATERING,
        status: VendorStatus.NEGOTIATING,
        contactName: "Sarah Chen",
        email: "catering@metro.demo.example",
        costPaise: 25000000,
        paidPaise: 0,
      },
    ],
  });

  // Budget Plans & Expenses
  await prisma.expense.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.budgetPlan.deleteMany({ where: { eventId: summitEvent.id } });

  await prisma.budgetPlan.createMany({
    data: [
      {
        eventId: summitEvent.id,
        category: BudgetCategory.VENUE,
        plannedPaise: 35000000,
      },
      {
        eventId: summitEvent.id,
        category: BudgetCategory.FOOD,
        plannedPaise: 25000000,
      },
      {
        eventId: summitEvent.id,
        category: BudgetCategory.MARKETING,
        plannedPaise: 8000000,
      },
    ],
  });

  await prisma.expense.createMany({
    data: [
      {
        eventId: summitEvent.id,
        category: BudgetCategory.VENUE,
        description: "Convention Hall Rental (Deposit)",
        amountPaise: 15000000,
        spentOn: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        createdById: finance.id,
      },
      {
        eventId: summitEvent.id,
        category: BudgetCategory.MARKETING,
        description: "Badges and Lanyards Printing",
        amountPaise: 4500000,
        spentOn: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
        createdById: finance.id,
      },
    ],
  });

  // Guests with all statuses (INVITED, REGISTERED, CONFIRMED, DECLINED, ATTENDED, NO_SHOW)
  await prisma.guest.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.guest.createMany({
    data: [
      {
        eventId: summitEvent.id,
        name: "Taylor Reed",
        email: "taylor.reed@guest.demo.example",
        phone: "+91 00000 00001",
        status: GuestStatus.CONFIRMED,
        source: GuestSource.MANUAL,
      },
      {
        eventId: summitEvent.id,
        name: "Jordan Lee",
        email: "jordan.lee@guest.demo.example",
        phone: "+91 00000 00002",
        status: GuestStatus.INVITED,
        source: GuestSource.CSV,
      },
      {
        eventId: summitEvent.id,
        name: "Morgan Bailey",
        email: "morgan.bailey@guest.demo.example",
        phone: "+91 00000 00003",
        status: GuestStatus.REGISTERED,
        source: GuestSource.RSVP_LINK,
      },
      {
        eventId: summitEvent.id,
        name: "Casey Patel",
        email: "casey.patel@guest.demo.example",
        phone: "+91 00000 00004",
        status: GuestStatus.DECLINED,
        source: GuestSource.RSVP_LINK,
      },
      {
        eventId: summitEvent.id,
        name: "Riley Davis",
        email: "riley.davis@guest.demo.example",
        phone: "+91 00000 00005",
        status: GuestStatus.ATTENDED,
        source: GuestSource.MANUAL,
      },
      {
        eventId: summitEvent.id,
        name: "Avery Quinn",
        email: "avery.quinn@guest.demo.example",
        phone: "+91 00000 00006",
        status: GuestStatus.NO_SHOW,
        source: GuestSource.MANUAL,
      },
    ],
  });

  // Published Form with Responses
  await prisma.form.deleteMany({ where: { eventId: summitEvent.id } });
  const form = await prisma.form.create({
    data: {
      eventId: summitEvent.id,
      title: "Attendee Dietary Preferences & Workshop Selection",
      description: "Help our team plan menu portions and breakout session seating.",
      status: FormStatus.PUBLISHED,
      publicId: "demo-summit-diet-form",
      confirmationMessage: "Thank you! Your preferences have been recorded.",
      createdById: organizer.id,
      fields: {
        create: [
          {
            label: "Dietary Restrictions",
            type: FormFieldType.DROPDOWN,
            required: true,
            options: ["None", "Vegetarian", "Vegan", "Gluten-Free", "Halal", "Kosher"],
            sortOrder: 1,
          },
          {
            label: "Which breakout session will you attend?",
            type: FormFieldType.RADIO,
            required: true,
            options: ["Cloud Infrastructure", "AI Systems", "Security & Governance"],
            sortOrder: 2,
          },
          {
            label: "Additional notes for organizers",
            type: FormFieldType.LONG_TEXT,
            required: false,
            sortOrder: 3,
          },
        ],
      },
    },
    include: { fields: true },
  });

  // Form responses
  await prisma.formResponse.createMany({
    data: [
      {
        formId: form.id,
        answers: {
          [form.fields[0].id]: "Vegetarian",
          [form.fields[1].id]: "Cloud Infrastructure",
          [form.fields[2].id]: "Looking forward to the networking lunch!",
        },
        fieldsSnapshot: form.fields.map((f) => ({ id: f.id, label: f.label, type: f.type })),
      },
      {
        formId: form.id,
        answers: {
          [form.fields[0].id]: "None",
          [form.fields[1].id]: "AI Systems",
          [form.fields[2].id]: "",
        },
        fieldsSnapshot: form.fields.map((f) => ({ id: f.id, label: f.label, type: f.type })),
      },
    ],
  });

  // Free Ticket Type with Completed Free Orders & Tickets
  await prisma.ticket.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.orderItem.deleteMany({ where: { order: { eventId: summitEvent.id } } });
  await prisma.order.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.ticketType.deleteMany({ where: { eventId: summitEvent.id } });
  const ticketType = await prisma.ticketType.create({
    data: {
      eventId: summitEvent.id,
      name: "General Admission Pass",
      description: "Complimentary access to all keynote sessions and expo floor.",
      pricePaise: 0, // FREE TICKETING
      quantityTotal: 250,
      maxPerOrder: 2,
      isActive: true,
      sortOrder: 1,
    },
  });

  const orderId = `demo-ord-${Date.now().toString().slice(-6)}`;
  const order = await prisma.order.create({
    data: {
      id: orderId,
      eventId: summitEvent.id,
      buyerName: "Morgan Bailey",
      buyerEmail: "morgan.bailey@buyer.demo.example",
      buyerPhone: "+91 00000 00003",
      status: OrderStatus.COMPLETED,
      totalPaise: 0,
      idempotencyKey: `demo-idem-${orderId}`,
      accessTokenHash: crypto.createHash("sha256").update(`demo-token-${orderId}`).digest("hex"),
      orderItems: {
        create: {
          ticketTypeId: ticketType.id,
          quantity: 2,
          unitPricePaise: 0,
        },
      },
    },
  });

  await prisma.ticket.createMany({
    data: [
      {
        orderId: order.id,
        eventId: summitEvent.id,
        ticketTypeId: ticketType.id,
        holderName: "Morgan Bailey",
        code: `DEMO-TKT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        status: TicketStatus.VALID,
      },
      {
        orderId: order.id,
        eventId: summitEvent.id,
        ticketTypeId: ticketType.id,
        holderName: "Sam Bailey",
        code: `DEMO-TKT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        status: TicketStatus.USED,
        checkedInAt: new Date(now.getTime() - 3600000),
        checkedInById: volunteer.id,
      },
    ],
  });

  // Notifications
  await prisma.notification.deleteMany({ where: { userId: organizer.id } });
  await prisma.notification.createMany({
    data: [
      {
        userId: organizer.id,
        eventId: summitEvent.id,
        type: NotificationType.NEW_GUEST_REGISTERED,
        title: "New Guest Registered",
        body: "Morgan Bailey registered for Demo: Global Tech Innovation Summit",
        linkPath: `/dashboard/events/${summitEvent.id}/guests`,
        dedupeKey: `demo-notif-guest-${summitEvent.id}`,
      },
      {
        userId: organizer.id,
        eventId: summitEvent.id,
        type: NotificationType.TASK_OVERDUE,
        title: "Task Overdue",
        body: "Finalize Lunch Catering Order is past its due date.",
        linkPath: `/dashboard/events/${summitEvent.id}/tasks`,
        dedupeKey: `demo-notif-task-${summitEvent.id}`,
      },
    ],
  });

  // Readiness Snapshot
  await prisma.readinessSnapshot.deleteMany({ where: { eventId: summitEvent.id } });
  await prisma.readinessSnapshot.create({
    data: {
      eventId: summitEvent.id,
      createdById: organizer.id,
      score: 78,
      passedCount: 7,
      applicableCount: 9,
      failedIds: ["catering_unconfirmed", "budget_unbalanced"],
    },
  });

  console.log("\n==========================================================");
  console.log("   ✅ DEMO DATA SEEDED SUCCESSFULLY");
  console.log("==========================================================");
  console.log("Credentials (randomly generated, PRINTED ONCE):");
  console.log("----------------------------------------------------------");
  console.log(`Organizer: organizer@demo.example  Password: ${organizerPassword}`);
  console.log(`Finance  : finance@demo.example    Password: ${financePassword}`);
  console.log(`Volunteer: volunteer@demo.example  Password: ${volunteerPassword}`);
  console.log("----------------------------------------------------------");
  console.log(`Explore Event: /e/${summitEvent.publicSlug}`);
  console.log("==========================================================\n");
}

if (process.argv[1]?.endsWith("seed-demo.ts")) {
  seedDemoData()
    .catch((err) => {
      console.error("Demo seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

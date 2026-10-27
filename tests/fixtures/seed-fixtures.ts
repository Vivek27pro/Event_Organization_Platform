import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { assertTestDatabase } from "../../src/lib/test-guard";

export interface FixtureUser {
  id: string;
  name: string;
  email: string;
  password: string;
  globalRole: "USER" | "ADMIN";
}

export interface TestFixtures {
  organizer: FixtureUser;
  finance: FixtureUser;
  volunteer: FixtureUser;
  admin: FixtureUser;
  secondOrganizer: FixtureUser;
  primaryEventId: string;
  secondEventId: string;
}

const FIXTURES_FILE = path.join(process.cwd(), ".test-fixtures.json");

/**
 * Deterministically seeds the test database with standard roles and events.
 * Asserts test database safety before performing any mutations.
 */
export async function seedTestFixtures(prisma: PrismaClient): Promise<TestFixtures> {
  // Safety guard
  assertTestDatabase();

  const saltRounds = 10; // Fast for tests while secure
  const defaultPassword = "TestPassword123!@" + crypto.randomBytes(4).toString("hex");

  const usersData: Array<{
    key: keyof Omit<TestFixtures, "primaryEventId" | "secondEventId">;
    name: string;
    email: string;
    globalRole: "USER" | "ADMIN";
  }> = [
    { key: "organizer", name: "Alice Organizer", email: "organizer@test.internal", globalRole: "USER" },
    { key: "finance", name: "Frank Finance", email: "finance@test.internal", globalRole: "USER" },
    { key: "volunteer", name: "Val Volunteer", email: "volunteer@test.internal", globalRole: "USER" },
    { key: "admin", name: "Adam Admin", email: "admin@test.internal", globalRole: "ADMIN" },
    { key: "secondOrganizer", name: "Bob SecondOrganizer", email: "organizer2@test.internal", globalRole: "USER" },
  ];

  const passwordHash = await bcrypt.hash(defaultPassword, saltRounds);
  const userRecords: Record<string, FixtureUser> = {};

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        passwordHash,
        globalRole: u.globalRole,
        emailVerifiedAt: new Date(),
        disabledAt: null,
      },
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        globalRole: u.globalRole,
        emailVerifiedAt: new Date(),
        disabledAt: null,
      },
    });

    userRecords[u.key] = {
      id: user.id,
      name: user.name ?? u.name,
      email: user.email,
      password: defaultPassword,
      globalRole: u.globalRole,
    };
  }

  // Ensure all 12 system categories exist
  const SYSTEM_CATEGORIES = [
    { name: "Wedding", slug: "wedding" },
    { name: "Birthday", slug: "birthday" },
    { name: "College/School", slug: "college-school" },
    { name: "Corporate", slug: "corporate" },
    { name: "Concert", slug: "concert" },
    { name: "Sports", slug: "sports" },
    { name: "Festival", slug: "festival" },
    { name: "Conference", slug: "conference" },
    { name: "Exhibition", slug: "exhibition" },
    { name: "Private Party", slug: "private-party" },
    { name: "Social Gathering", slug: "social-gathering" },
    { name: "Online/Hybrid", slug: "online-hybrid" },
  ];

  let systemCat: any = null;
  for (const cat of SYSTEM_CATEGORIES) {
    const upserted = await prisma.eventCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, isSystem: true },
      create: { name: cat.name, slug: cat.slug, isSystem: true },
    });
    if (cat.slug === "conference") {
      systemCat = upserted;
    }
  }

  // Create or update Primary Event for Organizer with team members
  const primaryEvent = await prisma.event.upsert({
    where: { publicSlug: "primary-test-event" },
    update: {
      name: "Primary Test Conference",
      ownerId: userRecords.organizer.id,
      categoryId: systemCat.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      visibility: "PUBLIC",
      venueName: "Metropolitan Expo Center",
      startsAt: new Date(Date.now() + 14 * 86400000),
      endsAt: new Date(Date.now() + 15 * 86400000),
      description: "Primary deterministic event fixture for end-to-end tests.",
      listedInExplore: true,
    },
    create: {
      name: "Primary Test Conference",
      publicSlug: "primary-test-event",
      ownerId: userRecords.organizer.id,
      categoryId: systemCat.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      visibility: "PUBLIC",
      venueName: "Metropolitan Expo Center",
      startsAt: new Date(Date.now() + 14 * 86400000),
      endsAt: new Date(Date.now() + 15 * 86400000),
      description: "Primary deterministic event fixture for end-to-end tests.",
      listedInExplore: true,
    },
  });

  // Attach Organizer as OWNER
  await prisma.eventMember.upsert({
    where: {
      eventId_userId: {
        eventId: primaryEvent.id,
        userId: userRecords.organizer.id,
      },
    },
    update: { role: "OWNER" },
    create: {
      eventId: primaryEvent.id,
      userId: userRecords.organizer.id,
      role: "OWNER",
    },
  });

  // Attach Finance as FINANCE member
  await prisma.eventMember.upsert({
    where: {
      eventId_userId: {
        eventId: primaryEvent.id,
        userId: userRecords.finance.id,
      },
    },
    update: { role: "FINANCE" },
    create: {
      eventId: primaryEvent.id,
      userId: userRecords.finance.id,
      role: "FINANCE",
    },
  });

  // Attach Volunteer as VOLUNTEER member
  await prisma.eventMember.upsert({
    where: {
      eventId_userId: {
        eventId: primaryEvent.id,
        userId: userRecords.volunteer.id,
      },
    },
    update: { role: "VOLUNTEER" },
    create: {
      eventId: primaryEvent.id,
      userId: userRecords.volunteer.id,
      role: "VOLUNTEER",
    },
  });

  // Create isolated Second Organizer Event
  const secondEvent = await prisma.event.upsert({
    where: { publicSlug: "second-organizer-private-event" },
    update: {
      name: "Bob's Private Summit",
      ownerId: userRecords.secondOrganizer.id,
      categoryId: systemCat.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      visibility: "PRIVATE",
      venueName: "Secret HQ",
      startsAt: new Date(Date.now() + 20 * 86400000),
      description: "Isolated second organizer event.",
      listedInExplore: false,
    },
    create: {
      name: "Bob's Private Summit",
      publicSlug: "second-organizer-private-event",
      ownerId: userRecords.secondOrganizer.id,
      categoryId: systemCat.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      visibility: "PRIVATE",
      venueName: "Secret HQ",
      startsAt: new Date(Date.now() + 20 * 86400000),
      description: "Isolated second organizer event.",
      listedInExplore: false,
    },
  });

  await prisma.eventMember.upsert({
    where: {
      eventId_userId: {
        eventId: secondEvent.id,
        userId: userRecords.secondOrganizer.id,
      },
    },
    update: { role: "OWNER" },
    create: {
      eventId: secondEvent.id,
      userId: userRecords.secondOrganizer.id,
      role: "OWNER",
    },
  });

  const fixtures: TestFixtures = {
    organizer: userRecords.organizer,
    finance: userRecords.finance,
    volunteer: userRecords.volunteer,
    admin: userRecords.admin,
    secondOrganizer: userRecords.secondOrganizer,
    primaryEventId: primaryEvent.id,
    secondEventId: secondEvent.id,
  };

  // Persist to git-ignored file for test runner access
  fs.writeFileSync(FIXTURES_FILE, JSON.stringify(fixtures, null, 2), "utf-8");

  return fixtures;
}

export function loadTestFixtures(): TestFixtures | null {
  if (fs.existsSync(FIXTURES_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(FIXTURES_FILE, "utf-8"));
    } catch {
      return null;
    }
  }
  return null;
}

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const SYSTEM_CATEGORIES = [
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

async function main() {
  console.log("Seeding system event categories...");

  for (const cat of SYSTEM_CATEGORIES) {
    await prisma.eventCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        isSystem: true,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        isSystem: true,
      },
    });
  }

  console.log(`✓ Seeded ${SYSTEM_CATEGORIES.length} system event categories.`);
}

main()
  .catch((e) => {
    console.error("Error running seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

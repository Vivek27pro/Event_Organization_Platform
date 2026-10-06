import { prisma } from "../src/lib/db";
import bcrypt from "bcryptjs";

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("FATAL: scripts/dev-create-demo-user.ts is strictly for LOCAL DEVELOPMENT ONLY.");
    console.error("Refusing to run in production environment.");
    process.exit(1);
  }

  const email = "organizer@example.com";
  const rawPassword = "Password123!";
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      emailVerifiedAt: new Date(),
    },
    create: {
      email,
      name: "Demo Organizer",
      passwordHash,
      globalRole: "USER",
      intendedUse: "ORGANIZE",
      emailVerifiedAt: new Date(),
    },
  });

  console.log("==========================================================");
  console.log("   LOCAL DEVELOPMENT DEMO USER INITIALIZED");
  console.log("==========================================================");
  console.log(`User ID : ${user.id}`);
  console.log(`Email   : ${user.email}`);
  console.log(`Password: ${rawPassword}`);
  console.log("NOTE: This account is for local dev/testing only.");
  console.log("==========================================================");
}

main()
  .catch((e) => {
    console.error("Failed to initialize demo user:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

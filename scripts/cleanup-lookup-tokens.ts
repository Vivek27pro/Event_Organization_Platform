import { prisma } from "../src/lib/db";

async function main() {
  const result = await prisma.ticketLookupToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  console.log(`[CLEANUP] Pruned ${result.count} expired ticket lookup tokens.`);
}

main()
  .catch((e) => {
    console.error("[CLEANUP ERROR]", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

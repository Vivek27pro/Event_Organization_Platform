import { prisma } from "../src/lib/db";
import { storage } from "../src/lib/storage";

async function main() {
  console.log("==================================================");
  console.log("   Document Storage & Database Consistency Audit  ");
  console.log("==================================================\n");

  const diskKeys = storage.listKeys ? await storage.listKeys() : [];
  const diskKeySet = new Set(diskKeys);

  const dbDocuments = await prisma.document.findMany({
    select: {
      id: true,
      eventId: true,
      title: true,
      storageKey: true,
      originalFilename: true,
    },
  });

  const dbKeySet = new Set(dbDocuments.map((d) => d.storageKey));

  const orphanDiskFiles = diskKeys.filter((k) => !dbKeySet.has(k));
  const missingDiskFiles = dbDocuments.filter((d) => !diskKeySet.has(d.storageKey));

  console.log(`Files found on disk:       ${diskKeys.length}`);
  console.log(`Document rows in database: ${dbDocuments.length}\n`);

  if (orphanDiskFiles.length === 0 && missingDiskFiles.length === 0) {
    console.log("✓ Storage and database are perfectly synchronized. No anomalies found.\n");
    return;
  }

  if (orphanDiskFiles.length > 0) {
    console.log(`⚠ Found ${orphanDiskFiles.length} orphan file(s) on disk with no database record:`);
    for (const key of orphanDiskFiles) {
      console.log(`  - Storage Key: ${key}`);
    }
    console.log("");
  }

  if (missingDiskFiles.length > 0) {
    console.log(`⚠ Found ${missingDiskFiles.length} database document(s) with missing files on disk:`);
    for (const doc of missingDiskFiles) {
      console.log(
        `  - Doc ID: ${doc.id} | Title: "${doc.title}" | Storage Key: ${doc.storageKey} | Event: ${doc.eventId}`
      );
    }
    console.log("");
  }

  console.log("Note: This script only reports inconsistencies and performs no deletions.\n");
}

main()
  .catch((err) => {
    console.error("Audit error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { prisma } from "../src/lib/db";
import { storage } from "../src/lib/storage";

import { env } from "../src/lib/env";

async function main() {
  console.log("==================================================");
  console.log(`   Document Storage & Database Consistency Audit  `);
  console.log(`   Active Provider: ${env.STORAGE_PROVIDER.toUpperCase()} `);
  console.log("==================================================\n");

  const storageKeys = await storage.listKeys();
  const storageKeySet = new Set(storageKeys);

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

  const orphanStorageFiles = storageKeys.filter((k) => !dbKeySet.has(k));
  const missingStorageFiles = dbDocuments.filter((d) => !storageKeySet.has(d.storageKey));

  console.log(`Files found in storage:    ${storageKeys.length}`);
  console.log(`Document rows in database: ${dbDocuments.length}\n`);

  if (orphanStorageFiles.length === 0 && missingStorageFiles.length === 0) {
    console.log("✓ Storage and database are perfectly synchronized. No anomalies found.\n");
    return;
  }

  if (orphanStorageFiles.length > 0) {
    console.log(`⚠ Found ${orphanStorageFiles.length} orphan file(s) in storage with no database record:`);
    for (const key of orphanStorageFiles) {
      console.log(`  - Storage Key: ${key}`);
    }
    console.log("");
  }

  if (missingStorageFiles.length > 0) {
    console.log(`⚠ Found ${missingStorageFiles.length} database document(s) with missing files in storage:`);
    for (const doc of missingStorageFiles) {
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

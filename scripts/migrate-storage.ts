import { LocalDiskStorage, S3Storage } from "../src/lib/storage";
import { env } from "../src/lib/env";
import { prisma } from "../src/lib/db";

async function main() {
  console.log("==================================================");
  console.log("      Local Disk -> S3 Storage Migration Tool     ");
  console.log("==================================================\n");

  if (!env.S3_BUCKET) {
    console.error("FATAL: S3_BUCKET is not configured. Set S3 environment variables first.");
    process.exit(1);
  }

  const local = new LocalDiskStorage();
  const s3 = new S3Storage();

  console.log(`Local Storage Dir: ${env.STORAGE_DIR}`);
  console.log(`Destination Bucket: ${env.S3_BUCKET} (${env.S3_REGION || "us-east-1"})`);
  if (env.S3_ENDPOINT) {
    console.log(`Destination Endpoint: ${env.S3_ENDPOINT}`);
  }
  console.log("");

  const localKeys = await local.listKeys();
  console.log(`Found ${localKeys.length} files in local disk storage.`);

  if (localKeys.length === 0) {
    console.log("No local files to migrate.\n");
    return;
  }

  let copied = 0;
  let alreadyInS3 = 0;
  let errors = 0;

  for (const key of localKeys) {
    try {
      const existsInS3 = await s3.exists(key);
      if (existsInS3) {
        alreadyInS3++;
        continue;
      }

      const fileBuffer = await local.read(key);
      await s3.write(key, fileBuffer);
      copied++;
      console.log(`✓ Copied: ${key} (${(fileBuffer.length / 1024).toFixed(1)} KB)`);
    } catch (err) {
      errors++;
      console.error(`✗ Error copying key ${key}:`, err instanceof Error ? err.message : String(err));
    }
  }

  console.log("\n--------------------------------------------------");
  console.log("Migration Summary:");
  console.log(`  Total local files:    ${localKeys.length}`);
  console.log(`  Newly copied to S3:   ${copied}`);
  console.log(`  Already in S3 (skip): ${alreadyInS3}`);
  console.log(`  Failed:               ${errors}`);
  console.log("--------------------------------------------------");
  console.log("Note: Source files on local disk were preserved (never deleted).\n");
}

main()
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

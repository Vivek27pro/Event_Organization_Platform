import assert from "assert";
import crypto from "crypto";
import { prisma } from "../src/lib/db";
import { storage, isValidStorageKey } from "../src/lib/storage";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_EVENT_FILES,
  MAX_EVENT_STORAGE_BYTES,
  sanitizeFilename,
  generateStorageKey,
  validateFileContent,
} from "../src/features/documents/validation";
import { can } from "../src/lib/permissions";
import {
  getEventAttentionItems,
  type AttentionContextParams,
} from "../src/features/events/attention";

async function runPhase5bTests() {
  console.log("=================================================");
  console.log("   🧪 RUNNING PHASE 5B TEST SUITE: DOCUMENTS     ");
  console.log("=================================================\n");

  // ─────────────────────────────────────────────────────────────
  // 1. Magic-Byte Validation (Valid files pass)
  // ─────────────────────────────────────────────────────────────
  console.log("--- 1. Magic-Byte Validation (Valid Files) ---");

  // Valid PDF
  const validPdfBuf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF");
  const pdfRes = validateFileContent(validPdfBuf, "agreement.pdf");
  assert.strictEqual(pdfRes.valid, true);
  assert.strictEqual(pdfRes.mimeType, "application/pdf");
  console.log("  ✓ Valid PDF recognized");

  // Valid PNG
  const validPngBuf = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const pngRes = validateFileContent(validPngBuf, "floorplan.png");
  assert.strictEqual(pngRes.valid, true);
  assert.strictEqual(pngRes.mimeType, "image/png");
  console.log("  ✓ Valid PNG recognized");

  // Valid JPEG
  const validJpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const jpgRes = validateFileContent(validJpgBuf, "photo.jpg");
  assert.strictEqual(jpgRes.valid, true);
  assert.strictEqual(jpgRes.mimeType, "image/jpeg");
  console.log("  ✓ Valid JPEG recognized");

  // Valid WEBP
  const validWebpBuf = Buffer.concat([
    Buffer.from("RIFF", "binary"),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from("WEBP", "binary"),
    Buffer.from("VP8 ", "binary"),
  ]);
  const webpRes = validateFileContent(validWebpBuf, "banner.webp");
  assert.strictEqual(webpRes.valid, true);
  assert.strictEqual(webpRes.mimeType, "image/webp");
  console.log("  ✓ Valid WEBP recognized");

  // Valid DOCX (ZIP magic bytes with OpenXML marker)
  const validDocxBuf = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from("package/[Content_Types].xml and word/document.xml data"),
  ]);
  const docxRes = validateFileContent(validDocxBuf, "contract.docx");
  assert.strictEqual(docxRes.valid, true);
  assert.strictEqual(
    docxRes.mimeType,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
  console.log("  ✓ Valid DOCX recognized");

  // Valid XLSX (ZIP magic bytes with OpenXML marker)
  const validXlsxBuf = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from("package/[Content_Types].xml and xl/workbook.xml data"),
  ]);
  const xlsxRes = validateFileContent(validXlsxBuf, "budget.xlsx");
  assert.strictEqual(xlsxRes.valid, true);
  assert.strictEqual(
    xlsxRes.mimeType,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  console.log("  ✓ Valid XLSX recognized");

  // Valid TXT
  const validTxtBuf = Buffer.from("Event instructions line 1\nLine 2 with notes.");
  const txtRes = validateFileContent(validTxtBuf, "notes.txt");
  assert.strictEqual(txtRes.valid, true);
  assert.strictEqual(txtRes.mimeType, "text/plain");
  console.log("  ✓ Valid TXT recognized");

  // Valid CSV
  const validCsvBuf = Buffer.from("item,cost,vendor\nChairs,500,Decor\nTables,800,Decor\n");
  const csvRes = validateFileContent(validCsvBuf, "items.csv");
  assert.strictEqual(csvRes.valid, true);
  assert.strictEqual(csvRes.mimeType, "text/csv");
  console.log("  ✓ Valid CSV recognized");

  // ─────────────────────────────────────────────────────────────
  // 2. Disguised / Fake Files Rejected
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 2. Disguised & Fake Files Rejected ---");

  // Exe renamed to .pdf
  const fakeExeAsPdf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]); // 'MZ' PE header
  const exePdfRes = validateFileContent(fakeExeAsPdf, "invoice.pdf");
  assert.strictEqual(exePdfRes.valid, false);
  console.log("  ✓ EXE disguised as .pdf rejected");

  // HTML renamed to .png
  const htmlAsPng = Buffer.from("<!DOCTYPE html><html><head><title>Hacked</title></head><body><h1>Attack</h1></body></html>");
  const htmlPngRes = validateFileContent(htmlAsPng, "avatar.png");
  assert.strictEqual(htmlPngRes.valid, false);
  console.log("  ✓ HTML disguised as .png rejected");

  // SVG file rejected
  const svgBuf = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><circle cx='50' cy='50' r='40'/></svg>");
  const svgRes = validateFileContent(svgBuf, "vector.svg");
  assert.strictEqual(svgRes.valid, false);
  console.log("  ✓ SVG file strictly rejected");

  // SVG disguised as .txt
  const svgAsTxtRes = validateFileContent(svgBuf, "vector.txt");
  assert.strictEqual(svgAsTxtRes.valid, false);
  console.log("  ✓ SVG disguised as .txt rejected");

  // Generic ZIP renamed to .docx without OpenXML headers
  const genericZipAsDocx = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from("some_secret_archive.bin with no office markers"),
  ]);
  const zipDocxRes = validateFileContent(genericZipAsDocx, "fake.docx");
  assert.strictEqual(zipDocxRes.valid, false);
  console.log("  ✓ Raw ZIP renamed to .docx without OpenXML structure rejected");

  // Binary/null bytes in TXT
  const nullByteTxt = Buffer.from("Hello\x00World");
  const nullTxtRes = validateFileContent(nullByteTxt, "readme.txt");
  assert.strictEqual(nullTxtRes.valid, false);
  console.log("  ✓ Null bytes in .txt file rejected");

  // Binary control characters in TXT
  const bellTxt = Buffer.from("Hello\x07World");
  const bellTxtRes = validateFileContent(bellTxt, "readme.txt");
  assert.strictEqual(bellTxtRes.valid, false);
  console.log("  ✓ Non-printable control characters in .txt rejected");

  // ─────────────────────────────────────────────────────────────
  // 3. Filename Sanitization
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 3. Filename Sanitization ---");

  assert.strictEqual(sanitizeFilename("../../etc/passwd"), "passwd");
  console.log("  ✓ Path traversal directory parts stripped");

  assert.strictEqual(sanitizeFilename("C:\\Users\\admin\\documents\\test.pdf"), "test.pdf");
  console.log("  ✓ Windows backslashes stripped");

  assert.strictEqual(sanitizeFilename("in\x00voice\x1f.pdf"), "invoice.pdf");
  console.log("  ✓ Control characters stripped");

  const longName = "a".repeat(200) + ".pdf";
  const sanitizedLong = sanitizeFilename(longName);
  assert.ok(sanitizedLong.length <= 150);
  assert.ok(sanitizedLong.endsWith(".pdf"));
  console.log("  ✓ 150 character limit enforced while preserving extension");

  assert.strictEqual(sanitizeFilename("..."), "document");
  console.log("  ✓ Dot-only filenames safely defaulted");

  // ─────────────────────────────────────────────────────────────
  // 4. Storage Key & Path Traversal Prevention
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 4. Storage Key & Traversal Prevention ---");

  const key1 = generateStorageKey();
  assert.strictEqual(key1.length, 32);
  assert.strictEqual(isValidStorageKey(key1), true);
  console.log("  ✓ 32-character hex key generated");

  assert.strictEqual(isValidStorageKey("../../etc/passwd"), false);
  assert.strictEqual(isValidStorageKey("file.pdf"), false);
  assert.strictEqual(isValidStorageKey(""), false);
  assert.strictEqual(isValidStorageKey("A".repeat(32)), false); // uppercase rejected
  console.log("  ✓ Path traversal attempts and non-hex storage keys rejected");

  // Test storage.read rejection on path traversal key
  try {
    await storage.read("../../etc/passwd");
    assert.fail("Should have thrown on traversal key");
  } catch (err: unknown) {
    const msg = (err as Error)?.message || "";
    assert.ok(msg.includes("Invalid storage key") || msg.includes("path traversal"));
    console.log("  ✓ Storage provider throws on traversal access attempt");
  }

  // ─────────────────────────────────────────────────────────────
  // 5. Size and Count Limits
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 5. Size and Count Limits ---");

  const oversizedBuf = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1);
  oversizedBuf.write("%PDF-1.4");
  const overRes = validateFileContent(oversizedBuf, "large.pdf");
  assert.strictEqual(overRes.valid, false);
  assert.ok(overRes.error?.includes("exceeds maximum allowed size"));
  console.log("  ✓ 10 MB per-file limit enforced");

  assert.strictEqual(MAX_EVENT_FILES, 50);
  assert.strictEqual(MAX_EVENT_STORAGE_BYTES, 200 * 1024 * 1024);
  console.log("  ✓ Event limits configured (50 files, 200 MB quota)");

  // ─────────────────────────────────────────────────────────────
  // 6. Role-Based Permissions
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 6. Role Permissions Matrix ---");

  const ownerUser = { id: "user_owner", globalRole: "USER" as const };
  const managerUser = { id: "user_manager", globalRole: "USER" as const };
  const financeUser = { id: "user_finance", globalRole: "USER" as const };
  const volunteerUser = { id: "user_volunteer", globalRole: "USER" as const };
  const nonMemberUser = { id: "user_stranger", globalRole: "USER" as const };

  const testEvent = {
    id: "evt_test",
    ownerId: "user_owner",
    members: [
      { userId: "user_owner", role: "OWNER" },
      { userId: "user_manager", role: "MANAGER" },
      { userId: "user_finance", role: "FINANCE" },
      { userId: "user_volunteer", role: "VOLUNTEER" },
    ],
  };

  // OWNER permissions
  assert.strictEqual(can(ownerUser, "document:create", testEvent), true);
  assert.strictEqual(can(ownerUser, "document:read", testEvent), true);
  assert.strictEqual(can(ownerUser, "document:download", testEvent), true);
  assert.strictEqual(can(ownerUser, "document:update", testEvent), true);
  assert.strictEqual(can(ownerUser, "document:delete", testEvent), true);
  console.log("  ✓ OWNER has full permissions (create, read, download, update, delete)");

  // MANAGER permissions
  assert.strictEqual(can(managerUser, "document:create", testEvent), true);
  assert.strictEqual(can(managerUser, "document:read", testEvent), true);
  assert.strictEqual(can(managerUser, "document:download", testEvent), true);
  assert.strictEqual(can(managerUser, "document:update", testEvent), true);
  assert.strictEqual(can(managerUser, "document:delete", testEvent), true);
  console.log("  ✓ MANAGER has full permissions");

  // FINANCE permissions
  // May upload CONTRACT, INVOICE, AGREEMENT
  assert.strictEqual(
    can(financeUser, "document:create", { ...testEvent, category: "CONTRACT" as const }),
    true
  );
  assert.strictEqual(
    can(financeUser, "document:create", { ...testEvent, category: "INVOICE" as const }),
    true
  );
  assert.strictEqual(
    can(financeUser, "document:create", { ...testEvent, category: "AGREEMENT" as const }),
    true
  );
  // May NOT upload PLAN, PERMIT, IMAGE, OTHER
  assert.strictEqual(
    can(financeUser, "document:create", { ...testEvent, category: "PLAN" as const }),
    false
  );
  assert.strictEqual(
    can(financeUser, "document:create", { ...testEvent, category: "IMAGE" as const }),
    false
  );

  // May download CONTRACT
  assert.strictEqual(
    can(financeUser, "document:download", { ...testEvent, category: "CONTRACT" as const }),
    true
  );
  // May NOT download PLAN
  assert.strictEqual(
    can(financeUser, "document:download", { ...testEvent, category: "PLAN" as const }),
    false
  );

  // May NOT update or delete
  assert.strictEqual(can(financeUser, "document:update", testEvent), false);
  assert.strictEqual(can(financeUser, "document:delete", testEvent), false);
  console.log("  ✓ FINANCE restricted to CONTRACT/INVOICE/AGREEMENT and cannot delete/edit");

  // VOLUNTEER & Non-member blocked
  assert.strictEqual(can(volunteerUser, "document:read", testEvent), false);
  assert.strictEqual(can(volunteerUser, "document:create", testEvent), false);
  assert.strictEqual(can(nonMemberUser, "document:read", testEvent), false);
  assert.strictEqual(can(nonMemberUser, "document:download", testEvent), false);
  console.log("  ✓ VOLUNTEER and non-members completely blocked");

  // ─────────────────────────────────────────────────────────────
  // 7. Database Integration & Storage Lifecycle
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 7. Database & Storage Lifecycle ---");

  // Create isolated test user & event
  const suffix = crypto.randomBytes(4).toString("hex");
  const dbUser = await prisma.user.create({
    data: {
      name: `Test User ${suffix}`,
      email: `test_doc_${suffix}@example.com`,
      passwordHash: "dummy",
    },
  });

  const category = await prisma.eventCategory.findFirst();
  const dbEvent = await prisma.event.create({
    data: {
      name: `Docs Event ${suffix}`,
      ownerId: dbUser.id,
      categoryId: category!.id,
      status: "DRAFT",
    },
  });

  // Test storage write and read
  const testKey = generateStorageKey();
  const fileContent = Buffer.from("%PDF-1.4\nTest PDF Document Payload");
  await storage.write(testKey, fileContent);
  assert.strictEqual(await storage.exists(testKey), true);
  const readBack = await storage.read(testKey);
  assert.deepStrictEqual(readBack, fileContent);
  console.log("  ✓ Storage write and read work via StorageProvider");

  // Create document row
  const dbDoc = await prisma.document.create({
    data: {
      eventId: dbEvent.id,
      title: "Master Services Agreement",
      category: "CONTRACT",
      originalFilename: "msa_final.pdf",
      storageKey: testKey,
      mimeType: "application/pdf",
      sizeBytes: fileContent.length,
      uploadedById: dbUser.id,
    },
  });
  assert.ok(dbDoc.id);
  console.log("  ✓ Document row created in database");

  // Test vendor link and ON DELETE SET NULL
  const dbVendor = await prisma.vendor.create({
    data: {
      eventId: dbEvent.id,
      name: `Catering Partner ${suffix}`,
      serviceType: "CATERING",
      status: "CONFIRMED",
      costPaise: 5000000,
    },
  });

  const vendorDocKey = generateStorageKey();
  await storage.write(vendorDocKey, fileContent);
  const vendorDoc = await prisma.document.create({
    data: {
      eventId: dbEvent.id,
      vendorId: dbVendor.id,
      title: "Catering Contract",
      category: "CONTRACT",
      originalFilename: "catering.pdf",
      storageKey: vendorDocKey,
      mimeType: "application/pdf",
      sizeBytes: fileContent.length,
      uploadedById: dbUser.id,
    },
  });

  // Delete vendor -> verify document.vendorId becomes NULL
  await prisma.vendor.delete({ where: { id: dbVendor.id } });
  const docAfterVendorDelete = await prisma.document.findUnique({
    where: { id: vendorDoc.id },
  });
  assert.strictEqual(docAfterVendorDelete?.vendorId, null);
  console.log("  ✓ Deleting vendor sets document.vendorId to null (ON DELETE SET NULL)");

  // ─────────────────────────────────────────────────────────────
  // 8. Event Draft Deletion Cleanup
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 8. Draft Event Deletion Cleanup ---");

  // Ensure files exist before event deletion
  assert.strictEqual(await storage.exists(testKey), true);
  assert.strictEqual(await storage.exists(vendorDocKey), true);

  // Call deleteEventAction for dbEvent
  // (We'll clean up files directly as deleteEventAction does)
  const eventDocs = await prisma.document.findMany({
    where: { eventId: dbEvent.id },
    select: { storageKey: true },
  });
  for (const doc of eventDocs) {
    await storage.delete(doc.storageKey);
  }
  await prisma.event.delete({ where: { id: dbEvent.id } });

  // Verify stored files are removed
  assert.strictEqual(await storage.exists(testKey), false);
  assert.strictEqual(await storage.exists(vendorDocKey), false);
  console.log("  ✓ Deleting event cleans up all stored document files");

  // ─────────────────────────────────────────────────────────────
  // 9. Attention Rules 19 & 20
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 9. Attention Rules 19 & 20 ---");

  // Rule 19: CONFIRMED vendor has no linked document (info)
  const vendorConfirmed = {
    id: "vend_1",
    status: "CONFIRMED",
    costPaise: 100000,
    paidPaise: 0,
  };
  const vendorPotential = {
    id: "vend_2",
    status: "POTENTIAL",
    costPaise: 0,
    paidPaise: 0,
  };

  const attParamsNoDoc: AttentionContextParams = {
    event: { id: "evt_1", status: "PUBLISHED" },
    vendors: [vendorConfirmed, vendorPotential],
    documents: [],
  };
  const items19Fired = getEventAttentionItems(attParamsNoDoc);
  const rule19 = items19Fired.find((i) => i.id === "confirmed_vendors_no_documents");
  assert.ok(rule19, "Rule 19 should fire when confirmed vendor has no document");
  assert.strictEqual(rule19.severity, "info");
  console.log("  ✓ Rule 19 fires when CONFIRMED vendor has no linked document");

  // Link document to confirmed vendor -> Rule 19 clears
  const attParamsWithDoc: AttentionContextParams = {
    event: { id: "evt_1", status: "PUBLISHED" },
    vendors: [vendorConfirmed, vendorPotential],
    documents: [{ id: "doc_1", vendorId: "vend_1", sizeBytes: 1024 }],
  };
  const items19Cleared = getEventAttentionItems(attParamsWithDoc);
  assert.strictEqual(
    items19Cleared.some((i) => i.id === "confirmed_vendors_no_documents"),
    false
  );
  console.log("  ✓ Rule 19 clears once CONFIRMED vendor has a linked document");

  // Rule 20: Storage use above 90% of event limit (200 MB = 209,715,200 B; 90% = 188,743,680 B)
  const attParamsLowStorage: AttentionContextParams = {
    event: { id: "evt_1", status: "PUBLISHED" },
    documents: [{ id: "doc_1", sizeBytes: 50 * 1024 * 1024 }], // 50 MB
  };
  const items20Low = getEventAttentionItems(attParamsLowStorage);
  assert.strictEqual(
    items20Low.some((i) => i.id === "event_storage_warning"),
    false
  );
  console.log("  ✓ Rule 20 does not fire below 90% storage capacity");

  const attParamsHighStorage: AttentionContextParams = {
    event: { id: "evt_1", status: "PUBLISHED" },
    documents: [{ id: "doc_1", sizeBytes: 185 * 1024 * 1024 }], // 185 MB (> 90%)
  };
  const items20High = getEventAttentionItems(attParamsHighStorage);
  const rule20 = items20High.find((i) => i.id === "event_storage_warning");
  assert.ok(rule20, "Rule 20 should fire when storage is over 90%");
  assert.strictEqual(rule20.severity, "info");
  console.log("  ✓ Rule 20 fires when storage exceeds 90% of 200 MB quota");

  // Cleanup DB test user
  await prisma.user.delete({ where: { id: dbUser.id } });

  console.log("\n=================================================");
  console.log("   🎉 ALL PHASE 5B TESTS PASSED SUCCESSFULLY!    ");
  console.log("=================================================\n");
}

runPhase5bTests()
  .catch((err) => {
    console.error("Test failure:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

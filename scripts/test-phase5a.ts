import { prisma } from "../src/lib/db";
import { Prisma } from "@prisma/client";
import { can } from "../src/lib/permissions";
import {
  generatePublicId,
  validateFieldOptions,
  validateFormSubmission,
  isValidPhoneNumber,
  type FormFieldDefinition,
  type FieldSnapshotItem,
} from "../src/features/forms/schemas";
import { FORM_TEMPLATES } from "../src/features/forms/templates";
import { getEventAttentionItems } from "../src/features/events/attention";
import { logAuditEvent } from "../src/lib/audit";
import bcrypt from "bcryptjs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ Assertion failed: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function runPhase5aTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 5A TEST SUITE: CUSTOM FORMS & RESPONSES");
  console.log("=======================================================\n");

  // -------------------------------------------------------------
  // TEST 1: Public ID Generation
  // -------------------------------------------------------------
  console.log("--- 1. Cryptographically Secure Public ID Generation ---");
  const id1 = generatePublicId();
  const id2 = generatePublicId();
  assert(id1.length >= 22, `Public ID length is ${id1.length} (must be >= 22 characters)`);
  assert(id1 !== id2, "Public IDs are unique across calls");
  const urlSafeRegex = /^[A-Za-z0-9_-]+$/;
  assert(urlSafeRegex.test(id1), "Public ID contains only URL-safe characters");

  // -------------------------------------------------------------
  // TEST 2: Field Options Validation
  // -------------------------------------------------------------
  console.log("\n--- 2. Field Choices / Options Validation Rules ---");
  const validOpts = validateFieldOptions(["Option 1", "Option 2", "Option 3"]);
  assert(validOpts.valid === true, "Valid 3 options accepted");
  assert(validOpts.options?.length === 3, "Returned sanitized options list");

  const tooFewOpts = validateFieldOptions(["Only One"]);
  assert(tooFewOpts.valid === false, "Fewer than 2 options rejected");

  const tooManyOpts = validateFieldOptions(Array.from({ length: 21 }, (_, i) => `Opt ${i}`));
  assert(tooManyOpts.valid === false, "More than 20 options rejected");

  const dupOpts = validateFieldOptions(["Vegetarian", "vegetarian"]);
  assert(dupOpts.valid === false, "Case-insensitive duplicate options rejected");

  const longOpt = validateFieldOptions(["Valid", "A".repeat(81)]);
  assert(longOpt.valid === false, "Option exceeding 80 characters rejected");

  const emptyOpt = validateFieldOptions(["Valid", "   "]);
  assert(emptyOpt.valid === false, "Empty whitespace option rejected");

  // -------------------------------------------------------------
  // TEST 3: Phone Number Validation Helper
  // -------------------------------------------------------------
  console.log("\n--- 3. Phone Number Validation Rules ---");
  assert(isValidPhoneNumber("+91 98765 43210"), "+91 98765 43210 is valid");
  assert(isValidPhoneNumber("(555) 123-4567"), "(555) 123-4567 is valid");
  assert(isValidPhoneNumber("9876543210"), "9876543210 is valid (10 digits)");
  assert(isValidPhoneNumber("1234567"), "1234567 is valid (7 digits)");
  assert(!isValidPhoneNumber("123456"), "123456 rejected (< 7 digits)");
  assert(!isValidPhoneNumber("1234567890123456"), "16 digits rejected (> 15 digits)");
  assert(!isValidPhoneNumber("+91-98765-CALLME"), "Letters rejected");
  assert(!isValidPhoneNumber("phone#1234567"), "Invalid symbols rejected");

  // -------------------------------------------------------------
  // TEST 4: Pure Form Submission Validation (All Field Types)
  // -------------------------------------------------------------
  console.log("\n--- 4. Pure Form Submission Validation Function ---");
  const testFields: FormFieldDefinition[] = [
    { id: "f_name", label: "Full Name", type: "TEXT", required: true },
    { id: "f_bio", label: "Bio", type: "LONG_TEXT", required: false },
    { id: "f_age", label: "Age", type: "NUMBER", required: true },
    { id: "f_email", label: "Email", type: "EMAIL", required: true },
    { id: "f_phone", label: "Phone", type: "PHONE", required: false },
    { id: "f_meal", label: "Meal", type: "DROPDOWN", required: true, options: ["Veg", "Non-Veg"] },
    { id: "f_stay", label: "Stay", type: "RADIO", required: true, options: ["Yes", "No"] },
    { id: "f_sessions", label: "Sessions", type: "CHECKBOX", required: true, options: ["Keynote", "Workshop"] },
    { id: "f_date", label: "Date", type: "DATE", required: true },
  ];

  // Valid submission
  const validAnswers = {
    f_name: "Jane Doe",
    f_bio: "Software architect and speaker.",
    f_age: 30,
    f_email: "jane@example.com",
    f_phone: "+91 98765 43210",
    f_meal: "Veg",
    f_stay: "Yes",
    f_sessions: ["Keynote"],
    f_date: "2026-11-15",
  };
  const valResult = validateFormSubmission(testFields, validAnswers);
  assert(valResult.valid, "Valid answers pass validation cleanly");
  assert(valResult.sanitizedAnswers.f_name === "Jane Doe", "Text value preserved");
  assert(valResult.sanitizedAnswers.f_email === "jane@example.com", "Email preserved");

  // Missing required field
  const missingName = validateFormSubmission(testFields, { ...validAnswers, f_name: "" });
  assert(!missingName.valid, "Missing required field rejected");
  assert(Boolean(missingName.errors.f_name), "Error reported on missing required field");

  // Invalid email
  const badEmail = validateFormSubmission(testFields, { ...validAnswers, f_email: "notanemail" });
  assert(!badEmail.valid, "Invalid email format rejected");

  // Invalid dropdown choice
  const badChoice = validateFormSubmission(testFields, { ...validAnswers, f_meal: "Seafood" });
  assert(!badChoice.valid, "Dropdown value not in options list rejected");

  // Invalid checkbox choice
  const badCheckbox = validateFormSubmission(testFields, { ...validAnswers, f_sessions: ["Keynote", "Afterparty"] });
  assert(!badCheckbox.valid, "Checkbox choice not in options list rejected");

  // Empty required checkbox
  const emptyCheckbox = validateFormSubmission(testFields, { ...validAnswers, f_sessions: [] });
  assert(!emptyCheckbox.valid, "Empty required checkbox selection rejected");

  // Unknown field ID
  const unknownField = validateFormSubmission(testFields, { ...validAnswers, malicious_extra_id: "injected" });
  assert(!unknownField.valid, "Unknown field IDs are rejected");
  assert(Boolean(unknownField.errors.malicious_extra_id), "Unknown field error flagged");

  // Text length exceeded (> 200 chars for TEXT)
  const tooLongText = validateFormSubmission(testFields, { ...validAnswers, f_name: "A".repeat(201) });
  assert(!tooLongText.valid, "Text exceeding 200 characters rejected");

  // -------------------------------------------------------------
  // TEST 5: Form Templates Integrity
  // -------------------------------------------------------------
  console.log("\n--- 5. Pure Form Templates Integrity ---");
  assert(Boolean(FORM_TEMPLATES.basic_registration), "basic_registration template exists");
  assert(FORM_TEMPLATES.basic_registration.fields.length === 3, "basic_registration has 3 fields");

  assert(Boolean(FORM_TEMPLATES.wedding_guest), "wedding_guest template exists");
  assert(FORM_TEMPLATES.wedding_guest.fields.length === 5, "wedding_guest has 5 fields");

  assert(Boolean(FORM_TEMPLATES.conference_registration), "conference_registration template exists");
  assert(FORM_TEMPLATES.conference_registration.fields.length === 5, "conference_registration has 5 fields");

  // -------------------------------------------------------------
  // TEST 6: Role-Based Permissions
  // -------------------------------------------------------------
  console.log("\n--- 6. Role-Based Permissions per Event Role ---");
  const testOwner = { id: "u_owner", globalRole: "USER" };
  const testManager = { id: "u_manager", globalRole: "USER" };
  const testGuestMgr = { id: "u_guestmgr", globalRole: "USER" };
  const testFinance = { id: "u_finance", globalRole: "USER" };
  const testVolunteer = { id: "u_volunteer", globalRole: "USER" };
  const testNonMember = { id: "u_outsider", globalRole: "USER" };

  const eventContext = {
    id: "evt_test",
    ownerId: "u_owner",
    members: [
      { userId: "u_owner", role: "OWNER" },
      { userId: "u_manager", role: "MANAGER" },
      { userId: "u_guestmgr", role: "GUEST_MANAGER" },
      { userId: "u_finance", role: "FINANCE" },
      { userId: "u_volunteer", role: "VOLUNTEER" },
    ],
  };

  // OWNER checks
  assert(can(testOwner, "form:create", eventContext), "OWNER can create forms");
  assert(can(testOwner, "form:publish", eventContext), "OWNER can publish forms");
  assert(can(testOwner, "form:delete", eventContext), "OWNER can delete forms");
  assert(can(testOwner, "form:response_read", eventContext), "OWNER can read form responses");
  assert(can(testOwner, "form:response_delete", eventContext), "OWNER can delete form responses");

  // MANAGER checks
  assert(can(testManager, "form:create", eventContext), "MANAGER can create forms");
  assert(can(testManager, "form:publish", eventContext), "MANAGER can publish forms");
  assert(can(testManager, "form:delete", eventContext), "MANAGER can delete forms");
  assert(can(testManager, "form:response_read", eventContext), "MANAGER can read form responses");
  assert(can(testManager, "form:response_delete", eventContext), "MANAGER can delete form responses");

  // GUEST_MANAGER checks (read only)
  assert(can(testGuestMgr, "form:read", eventContext), "GUEST_MANAGER can read forms");
  assert(can(testGuestMgr, "form:response_read", eventContext), "GUEST_MANAGER can read responses");
  assert(!can(testGuestMgr, "form:create", eventContext), "GUEST_MANAGER cannot create forms");
  assert(!can(testGuestMgr, "form:update", eventContext), "GUEST_MANAGER cannot edit forms");
  assert(!can(testGuestMgr, "form:publish", eventContext), "GUEST_MANAGER cannot publish forms");
  assert(!can(testGuestMgr, "form:delete", eventContext), "GUEST_MANAGER cannot delete forms");
  assert(!can(testGuestMgr, "form:response_delete", eventContext), "GUEST_MANAGER cannot delete responses");

  // FINANCE, VOLUNTEER, Non-member (completely blocked)
  assert(!can(testFinance, "form:read", eventContext), "FINANCE blocked from forms");
  assert(!can(testVolunteer, "form:read", eventContext), "VOLUNTEER blocked from forms");
  assert(!can(testNonMember, "form:read", eventContext), "Non-member blocked from forms");
  assert(!can(testNonMember, "form:response_read", eventContext), "Non-member blocked from responses");

  // -------------------------------------------------------------
  // TEST 7: Database Form Creation, Snapshot, and Deletion
  // -------------------------------------------------------------
  console.log("\n--- 7. Database Form Creation & Snapshot Protection ---");
  const testEmail = `phase5a_test_${Date.now()}@example.com`;
  const passwordHash = await bcrypt.hash("Password123!", 10);

  const dbUser = await prisma.user.create({
    data: {
      name: "Phase 5A Tester",
      email: testEmail,
      passwordHash,
      globalRole: "USER",
    },
  });

  const category = await prisma.eventCategory.findFirst({ where: { isSystem: true } });
  const dbEvent = await prisma.event.create({
    data: {
      name: "Phase 5A Form Summit",
      ownerId: dbUser.id,
      categoryId: category!.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      startsAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // starts in 15 days
    },
  });

  await prisma.eventMember.create({
    data: {
      eventId: dbEvent.id,
      userId: dbUser.id,
      role: "OWNER",
    },
  });

  const formPublicId = generatePublicId();

  // Create Form with 2 fields: Field A ("Full Name", TEXT) and Field B ("Diet", DROPDOWN)
  const dbForm = await prisma.form.create({
    data: {
      eventId: dbEvent.id,
      title: "Conference RSVP",
      status: "PUBLISHED",
      publicId: formPublicId,
      createdById: dbUser.id,
      fields: {
        create: [
          { label: "Full Name", type: "TEXT", required: true, sortOrder: 0 },
          { label: "Diet", type: "DROPDOWN", required: true, options: ["Veg", "Non-Veg"], sortOrder: 1 },
        ],
      },
    },
    include: { fields: true },
  });
  assert(dbForm.fields.length === 2, "Form created with 2 fields");

  const [fieldA, fieldB] = dbForm.fields;

  // Submit response 1 (captures snapshot)
  const snapshot1: FieldSnapshotItem[] = [
    { id: fieldA.id, label: fieldA.label, type: fieldA.type },
    { id: fieldB.id, label: fieldB.label, type: fieldB.type },
  ];

  const response1 = await prisma.formResponse.create({
    data: {
      formId: dbForm.id,
      answers: {
        [fieldA.id]: "Alice Smith",
        [fieldB.id]: "Veg",
      },
      fieldsSnapshot: snapshot1 as unknown as Prisma.InputJsonValue,
    },
  });
  assert(Boolean(response1.id), "Response 1 created successfully");

  // Now mutate fields: delete field B and add field C ("Phone", PHONE)
  await prisma.formField.delete({ where: { id: fieldB.id } });
  const fieldC = await prisma.formField.create({
    data: {
      formId: dbForm.id,
      label: "Phone",
      type: "PHONE",
      required: false,
      sortOrder: 1,
    },
  });

  // Verify response 1 snapshot remains intact even though Field B was deleted from database
  const fetchedResponse1 = await prisma.formResponse.findUnique({
    where: { id: response1.id },
  });
  const snapshotData = fetchedResponse1?.fieldsSnapshot as unknown as FieldSnapshotItem[];
  assert(snapshotData.length === 2, "Response 1 snapshot maintains both fields");
  assert(snapshotData.some((f) => f.label === "Diet"), "Response 1 snapshot still contains deleted field 'Diet'");
  assert((fetchedResponse1?.answers as Record<string, unknown>)[fieldB.id] === "Veg", "Response 1 answer for deleted field preserved");

  // Submit response 2 with current fields (A and C)
  const snapshot2: FieldSnapshotItem[] = [
    { id: fieldA.id, label: fieldA.label, type: fieldA.type },
    { id: fieldC.id, label: fieldC.label, type: fieldC.type },
  ];
  const response2 = await prisma.formResponse.create({
    data: {
      formId: dbForm.id,
      answers: {
        [fieldA.id]: "Bob Jones",
        [fieldC.id]: "+91 99999 88888",
      },
      fieldsSnapshot: snapshot2 as unknown as Prisma.InputJsonValue,
    },
  });
  assert(Boolean(response2.id), "Response 2 recorded with updated fields");

  // AuditLog logging check for Form actions
  await logAuditEvent({
    userId: dbUser.id,
    action: "FORM_PUBLISHED",
    entityType: "FORM",
    entityId: dbForm.id,
    metadata: { formTitle: dbForm.title },
  });

  const auditPublished = await prisma.auditLog.findFirst({
    where: { action: "FORM_PUBLISHED", entityId: dbForm.id },
  });
  assert(Boolean(auditPublished), "AuditLog created for FORM_PUBLISHED");

  // Delete form response with audit logging
  await prisma.formResponse.delete({ where: { id: response2.id } });
  await logAuditEvent({
    userId: dbUser.id,
    action: "FORM_RESPONSE_DELETED",
    entityType: "FORM_RESPONSE",
    entityId: response2.id,
    metadata: { formId: dbForm.id },
  });
  const auditRespDeleted = await prisma.auditLog.findFirst({
    where: { action: "FORM_RESPONSE_DELETED", entityId: response2.id },
  });
  assert(Boolean(auditRespDeleted), "AuditLog created for FORM_RESPONSE_DELETED");
  assert(!JSON.stringify(auditRespDeleted?.metadata).includes("Bob Jones"), "AuditLog strictly omits answers and personal info");

  // Delete form with response count logging
  const currentCount = await prisma.formResponse.count({ where: { formId: dbForm.id } });
  await prisma.form.delete({ where: { id: dbForm.id } });
  await logAuditEvent({
    userId: dbUser.id,
    action: "FORM_DELETED",
    entityType: "FORM",
    entityId: dbForm.id,
    metadata: { responseCount: currentCount },
  });

  const auditFormDeleted = await prisma.auditLog.findFirst({
    where: { action: "FORM_DELETED", entityId: dbForm.id },
  });
  assert(Boolean(auditFormDeleted), "AuditLog created for FORM_DELETED");
  assert((auditFormDeleted?.metadata as Record<string, unknown>).responseCount === 1, "AuditLog logs responseCount");

  // -------------------------------------------------------------
  // TEST 8: Attention Rules 17 and 18
  // -------------------------------------------------------------
  console.log("\n--- 8. Attention Rules (Rule 17 & Rule 18) ---");
  const now = new Date("2026-10-01T12:00:00Z");
  const eventStartingSoon = {
    id: "evt_att",
    status: "PUBLISHED",
    startsAt: new Date("2026-10-20T12:00:00Z"), // starts in 19 days (< 30 days)
  };

  // Rule 17: PUBLISHED event starting in <30 days with no PUBLISHED form
  const attR17Fire = getEventAttentionItems({
    event: eventStartingSoon,
    forms: [
      { id: "f1", status: "DRAFT" },
      { id: "f2", status: "CLOSED" },
    ],
    now,
  });
  assert(
    attR17Fire.some((i) => i.id === "no_published_form"),
    "Rule 17 fires when event starts in <30 days with no PUBLISHED forms"
  );

  const attR17Clear = getEventAttentionItems({
    event: eventStartingSoon,
    forms: [
      { id: "f1", status: "PUBLISHED" },
    ],
    now,
  });
  assert(
    !attR17Clear.some((i) => i.id === "no_published_form"),
    "Rule 17 clears when a PUBLISHED form is present"
  );

  // Rule 18: a PUBLISHED form that has reached maxResponses
  const attR18Fire = getEventAttentionItems({
    event: eventStartingSoon,
    forms: [
      { id: "f_full", status: "PUBLISHED", maxResponses: 100, responseCount: 100 },
    ],
    now,
  });
  assert(
    attR18Fire.some((i) => i.id === "form_max_responses_f_full"),
    "Rule 18 fires when a PUBLISHED form reaches maxResponses"
  );

  const attR18Clear = getEventAttentionItems({
    event: eventStartingSoon,
    forms: [
      { id: "f_full", status: "PUBLISHED", maxResponses: 100, responseCount: 99 },
    ],
    now,
  });
  assert(
    !attR18Clear.some((i) => i.id === "form_max_responses_f_full"),
    "Rule 18 does not fire when responseCount < maxResponses"
  );

  // -------------------------------------------------------------
  // CLEANUP
  // -------------------------------------------------------------
  console.log("\n--- Cleaning up test artifacts ---");
  await prisma.event.delete({ where: { id: dbEvent.id } });
  await prisma.auditLog.deleteMany({ where: { userId: dbUser.id } });
  await prisma.user.delete({ where: { id: dbUser.id } });
  assert(true, "Test data cleaned up successfully");

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 5A TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("=======================================================\n");
}

runPhase5aTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});

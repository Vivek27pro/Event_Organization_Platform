"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  generatePublicId,
  validateFieldOptions,
  validateFormSubmission,
  formCreateSchema,
  formUpdateDetailsSchema,
  formSaveFieldsSchema,
  MAX_FORM_FIELDS,
  MAX_RESPONSES_HARD_CAP,
  type FormFieldDefinition,
  type FieldSnapshotItem,
} from "./schemas";
import { FORM_TEMPLATES } from "./templates";

/**
 * Creates a new form (blank or from template) in DRAFT status.
 */
export async function createFormAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = formCreateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid form input" };
    }

    const { eventId, title, description, confirmationMessage, closesAt, maxResponses, templateKey } = result.data;

    // Check permissions
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });
    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(user, "form:create", event)) {
      return { success: false, error: "You do not have permission to create forms for this event" };
    }

    const publicId = generatePublicId();

    const template = templateKey && FORM_TEMPLATES[templateKey] ? FORM_TEMPLATES[templateKey] : null;

    const initialTitle = title || template?.title || "Untitled Form";
    const initialDescription = description !== undefined ? description : template?.description || null;
    const initialConfirmation = confirmationMessage !== undefined ? confirmationMessage : template?.confirmationMessage || null;

    const form = await prisma.$transaction(async (tx) => {
      const createdForm = await tx.form.create({
        data: {
          eventId,
          title: initialTitle,
          description: initialDescription,
          confirmationMessage: initialConfirmation,
          closesAt: closesAt ? new Date(closesAt) : null,
          maxResponses: maxResponses || null,
          status: "DRAFT",
          publicId,
          createdById: user.id,
        },
      });

      if (template && template.fields.length > 0) {
        await tx.formField.createMany({
          data: template.fields.map((f, index) => ({
            formId: createdForm.id,
            label: f.label,
            type: f.type,
            required: f.required,
            helpText: f.helpText || null,
            placeholder: f.placeholder || null,
            options: f.options ? (f.options as Prisma.InputJsonValue) : Prisma.JsonNull,
            sortOrder: index,
          })),
        });
      }

      return createdForm;
    });

    revalidatePath(`/dashboard/events/${eventId}/forms`);
    return { success: true, formId: form.id };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to create form" };
  }
}

/**
 * Updates form meta details (title, description, confirmation message, closing date, max responses).
 */
export async function updateFormDetailsAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = formUpdateDetailsSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid form details" };
    }

    const { formId, title, description, confirmationMessage, closesAt, maxResponses } = result.data;

    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: { event: { include: { members: true } } },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:update", form.event)) {
      return { success: false, error: "You do not have permission to edit this form" };
    }

    await prisma.form.update({
      where: { id: formId },
      data: {
        title,
        description: description || null,
        confirmationMessage: confirmationMessage || null,
        closesAt: closesAt ? new Date(closesAt) : null,
        maxResponses: maxResponses || null,
      },
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    revalidatePath(`/dashboard/events/${form.eventId}/forms/${formId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update form details" };
  }
}

/**
 * Updates/replaces all form fields (with validation and reordering).
 */
export async function updateFormFieldsAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = formSaveFieldsSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid fields data" };
    }

    const { formId, fields } = result.data;

    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: { event: { include: { members: true } } },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:update", form.event)) {
      return { success: false, error: "You do not have permission to edit fields on this form" };
    }

    if (fields.length > MAX_FORM_FIELDS) {
      return { success: false, error: `A form cannot exceed ${MAX_FORM_FIELDS} fields` };
    }

    // Validate options for choice fields
    for (const f of fields) {
      if (f.type === "DROPDOWN" || f.type === "RADIO" || f.type === "CHECKBOX") {
        const optCheck = validateFieldOptions(f.options);
        if (!optCheck.valid) {
          return { success: false, error: `Field "${f.label}": ${optCheck.error}` };
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      // Delete old fields
      await tx.formField.deleteMany({
        where: { formId },
      });

      // Insert new fields
      if (fields.length > 0) {
        await tx.formField.createMany({
          data: fields.map((f, idx) => ({
            formId,
            label: f.label,
            type: f.type,
            required: f.required,
            helpText: f.helpText || null,
            placeholder: f.placeholder || null,
            options: f.options ? (f.options as Prisma.InputJsonValue) : Prisma.JsonNull,
            sortOrder: idx,
          })),
        });
      }
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    revalidatePath(`/dashboard/events/${form.eventId}/forms/${formId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to save form fields" };
  }
}

/**
 * Publishes a DRAFT or CLOSED form. A form must have at least 1 field to be published.
 */
export async function publishFormAction(formId: string) {
  try {
    const user = await requireUser();
    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: {
        fields: true,
        event: { include: { members: true } },
      },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:publish", form.event)) {
      return { success: false, error: "You do not have permission to publish this form" };
    }

    if (form.fields.length < 1) {
      return { success: false, error: "A form needs at least 1 field to be published" };
    }

    await prisma.form.update({
      where: { id: formId },
      data: { status: "PUBLISHED" },
    });

    await logAuditEvent({
      userId: user.id,
      action: "FORM_PUBLISHED",
      entityType: "FORM",
      entityId: form.id,
      metadata: { formTitle: form.title, previousStatus: form.status },
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    revalidatePath(`/dashboard/events/${form.eventId}/forms/${formId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to publish form" };
  }
}

/**
 * Closes an active PUBLISHED form.
 */
export async function closeFormAction(formId: string) {
  try {
    const user = await requireUser();
    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: { event: { include: { members: true } } },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:close", form.event)) {
      return { success: false, error: "You do not have permission to close this form" };
    }

    await prisma.form.update({
      where: { id: formId },
      data: { status: "CLOSED" },
    });

    await logAuditEvent({
      userId: user.id,
      action: "FORM_CLOSED",
      entityType: "FORM",
      entityId: form.id,
      metadata: { formTitle: form.title },
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    revalidatePath(`/dashboard/events/${form.eventId}/forms/${formId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to close form" };
  }
}

/**
 * Reopens a CLOSED form back to PUBLISHED.
 */
export async function reopenFormAction(formId: string) {
  return publishFormAction(formId);
}

/**
 * Duplicates an existing form into a new DRAFT copy with all its fields.
 */
export async function duplicateFormAction(formId: string) {
  try {
    const user = await requireUser();
    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: {
        fields: { orderBy: { sortOrder: "asc" } },
        event: { include: { members: true } },
      },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:create", form.event)) {
      return { success: false, error: "You do not have permission to duplicate this form" };
    }

    const publicId = generatePublicId();

    const duplicated = await prisma.$transaction(async (tx) => {
      const newForm = await tx.form.create({
        data: {
          eventId: form.eventId,
          title: `${form.title} (Copy)`,
          description: form.description,
          confirmationMessage: form.confirmationMessage,
          closesAt: form.closesAt,
          maxResponses: form.maxResponses,
          status: "DRAFT",
          publicId,
          createdById: user.id,
        },
      });

      if (form.fields.length > 0) {
        await tx.formField.createMany({
          data: form.fields.map((f, idx) => ({
            formId: newForm.id,
            label: f.label,
            type: f.type,
            required: f.required,
            helpText: f.helpText,
            placeholder: f.placeholder,
            options: f.options ? (f.options as Prisma.InputJsonValue) : Prisma.JsonNull,
            sortOrder: idx,
          })),
        });
      }

      return newForm;
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    return { success: true, formId: duplicated.id };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to duplicate form" };
  }
}

/**
 * Deletes a form, cascading fields and responses.
 * Logs response count in AuditLog metadata. Never logs personal data.
 */
export async function deleteFormAction(formId: string) {
  try {
    const user = await requireUser();
    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: {
        event: { include: { members: true } },
        _count: { select: { responses: true } },
      },
    });
    if (!form) {
      return { success: false, error: "Form not found" };
    }

    if (!can(user, "form:delete", form.event)) {
      return { success: false, error: "You do not have permission to delete this form" };
    }

    const responseCount = form._count.responses;

    await prisma.form.delete({
      where: { id: formId },
    });

    await logAuditEvent({
      userId: user.id,
      action: "FORM_DELETED",
      entityType: "FORM",
      entityId: formId,
      metadata: { responseCount },
    });

    revalidatePath(`/dashboard/events/${form.eventId}/forms`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete form" };
  }
}

/**
 * Deletes an individual form response.
 * Never logs response contents or personal data.
 */
export async function deleteFormResponseAction(params: { formId: string; responseId: string }) {
  try {
    const user = await requireUser();
    const { formId, responseId } = params;

    const response = await prisma.formResponse.findUnique({
      where: { id: responseId },
      include: {
        form: {
          include: {
            event: { include: { members: true } },
          },
        },
      },
    });
    if (!response || response.formId !== formId) {
      return { success: false, error: "Response not found" };
    }

    if (!can(user, "form:response_delete", response.form.event)) {
      return { success: false, error: "You do not have permission to delete this response" };
    }

    await prisma.formResponse.delete({
      where: { id: responseId },
    });

    await logAuditEvent({
      userId: user.id,
      action: "FORM_RESPONSE_DELETED",
      entityType: "FORM_RESPONSE",
      entityId: responseId,
      metadata: { formId },
    });

    revalidatePath(`/dashboard/events/${response.form.eventId}/forms/${formId}/responses`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete response" };
  }
}

/**
 * Public form submission endpoint (/f/[publicId]).
 * No login required. Anti-abuse protected: IP rate limited, honeypot, body size, response caps.
 */
export async function submitPublicFormAction(params: {
  publicId: string;
  answers: Record<string, unknown>;
  honeypot?: string;
}) {
  try {
    const { publicId, answers, honeypot } = params;

    // 1. IP Rate Limiting (10 submissions per minute per IP)
    const headersList = await headers();
    const clientIp = getClientIp(headersList);
    const rateCheck = await checkRateLimit(`form-submit:${clientIp}`, 10, 60_000);
    if (!rateCheck.success) {
      return {
        success: false,
        error: "Too many submission attempts. Please wait a minute and try again.",
      };
    }

    // 2. Fetch Form with its fields and event status
    const form = await prisma.form.findUnique({
      where: { publicId },
      include: {
        fields: { orderBy: { sortOrder: "asc" } },
        event: { select: { id: true, name: true, status: true, suspendedAt: true, startsAt: true } },
        _count: { select: { responses: true } },
      },
    });

    // Wrong or unknown link: generic "Form not found"
    if (!form) {
      return { success: false, notFound: true, error: "Form not found" };
    }

    // Event cancelled or suspended: no longer accepting responses
    if (form.event.status === "CANCELLED" || form.event.suspendedAt) {
      return { success: false, closed: true, error: "This form is no longer accepting responses" };
    }

    // Form status not PUBLISHED
    if (form.status !== "PUBLISHED") {
      return { success: false, closed: true, error: "This form is no longer accepting responses" };
    }

    // Check closesAt deadline
    if (form.closesAt && new Date() > new Date(form.closesAt)) {
      return { success: false, closed: true, error: "This form is no longer accepting responses" };
    }

    // Check maxResponses limit
    if (form.maxResponses !== null && form._count.responses >= form.maxResponses) {
      return { success: false, closed: true, error: "This form is no longer accepting responses" };
    }

    // Check system hard cap (5000 responses)
    if (form._count.responses >= MAX_RESPONSES_HARD_CAP) {
      return { success: false, closed: true, error: "This form is no longer accepting responses" };
    }

    // 3. Honeypot check: if filled, silently accept and discard without storing
    if (honeypot && typeof honeypot === "string" && honeypot.trim() !== "") {
      return {
        success: true,
        confirmationMessage:
          form.confirmationMessage || "Thank you! Your response has been recorded.",
      };
    }

    // 4. Server-side validation against CURRENT field definitions
    const fieldDefinitions: FormFieldDefinition[] = form.fields.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      required: f.required,
      helpText: f.helpText,
      placeholder: f.placeholder,
      options: Array.isArray(f.options) ? (f.options as string[]) : null,
      sortOrder: f.sortOrder,
    }));

    const validation = validateFormSubmission(fieldDefinitions, answers);
    if (!validation.valid) {
      return {
        success: false,
        validationErrors: validation.errors,
        error: "Please correct the highlighted errors and try again.",
      };
    }

    // 5. Fields snapshot captured at submit time
    const fieldsSnapshot: FieldSnapshotItem[] = form.fields.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
    }));

    // 6. Record FormResponse
    await prisma.formResponse.create({
      data: {
        formId: form.id,
        answers: validation.sanitizedAnswers as Prisma.InputJsonObject,
        fieldsSnapshot: fieldsSnapshot as unknown as Prisma.InputJsonValue,
      },
    });

    // Strict privacy rule: NEVER console.log or audit log form answers!
    return {
      success: true,
      confirmationMessage:
        form.confirmationMessage || "Thank you! Your response has been recorded.",
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "An unexpected error occurred submitting the form.",
    };
  }
}

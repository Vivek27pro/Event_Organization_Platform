import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { can, getUserEventRole } from "@/lib/permissions";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { storage } from "@/lib/storage";
import {
  MAX_UPLOAD_MB,
  MAX_FILE_SIZE_BYTES,
  MAX_EVENT_FILES,
  MAX_EVENT_STORAGE_BYTES,
  sanitizeFilename,
  generateStorageKey,
  validateFileContent,
} from "@/features/documents/validation";
import { uploadDocumentMetadataSchema } from "@/features/documents/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: eventId } = await params;

    // 1. Authentication check
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Event existence and membership check
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const role = getUserEventRole(session.user.id, event);
    if (!role) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    // 3. Rate limiting (10 uploads per minute per IP)
    const clientIp = getClientIp(req.headers);
    const rl = await checkRateLimit(`doc_upload:${clientIp}`, 10, 60_000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many upload requests. Please wait a minute before retrying." },
        { status: 429 }
      );
    }

    // 4. Early Content-Length check
    const contentLength = req.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_FILE_SIZE_BYTES + 1024 * 100) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size of ${MAX_UPLOAD_MB} MB` },
        { status: 413 }
      );
    }

    // 5. Read multipart form data
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const titleRaw = formData.get("title") as string | null;
    const categoryRaw = formData.get("category") as string | null;
    const vendorIdRaw = formData.get("vendorId") as string | null;

    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please select a non-empty file to upload" },
        { status: 400 }
      );
    }

    // Default title to original filename without extension if omitted
    const defaultTitle = file.name
      ? path.basename(file.name, path.extname(file.name)).trim() || "Document"
      : "Document";

    // 6. Validate metadata schema
    const metaParse = uploadDocumentMetadataSchema.safeParse({
      title: titleRaw?.trim() ? titleRaw.trim() : defaultTitle,
      category: categoryRaw,
      vendorId: vendorIdRaw?.trim() ? vendorIdRaw.trim() : null,
    });

    if (!metaParse.success) {
      return NextResponse.json(
        { error: metaParse.error.issues[0]?.message || "Invalid document details" },
        { status: 400 }
      );
    }

    const { title, category, vendorId } = metaParse.data;

    // 7. Permission check
    // OWNER/MANAGER: any category
    // FINANCE: CONTRACT, INVOICE, AGREEMENT only
    // Others: denied
    if (!can(session.user, "document:create", { ...event, category })) {
      return NextResponse.json(
        { error: "Unauthorized: You do not have permission to upload documents in this category." },
        { status: 403 }
      );
    }

    // 8. If vendorId provided, check it belongs to this event
    if (vendorId) {
      const vendor = await prisma.vendor.findFirst({
        where: { id: vendorId, eventId },
      });
      if (!vendor) {
        return NextResponse.json(
          { error: "Selected vendor does not belong to this event" },
          { status: 400 }
        );
      }
    }

    // 9. Read file bytes and verify size limit
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size of ${MAX_UPLOAD_MB} MB` },
        { status: 413 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size of ${MAX_UPLOAD_MB} MB` },
        { status: 413 }
      );
    }

    // 10. Check event document count limit (50) and storage limit (200 MB)
    const docCount = await prisma.document.count({ where: { eventId } });
    if (docCount >= MAX_EVENT_FILES) {
      return NextResponse.json(
        { error: `Maximum document limit reached (${MAX_EVENT_FILES} files per event)` },
        { status: 400 }
      );
    }

    const storageSum = await prisma.document.aggregate({
      where: { eventId },
      _sum: { sizeBytes: true },
    });
    const currentBytes = storageSum._sum.sizeBytes ?? 0;
    if (currentBytes + buffer.length > MAX_EVENT_STORAGE_BYTES) {
      return NextResponse.json(
        { error: "Event storage limit exceeded (maximum 200 MB total)" },
        { status: 400 }
      );
    }

    // 11. Content validation (magic bytes, structural integrity, extension matching)
    const validation = validateFileContent(buffer, file.name);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error || "File validation failed" },
        { status: 400 }
      );
    }

    // 12. Write to storage via StorageProvider
    const storageKey = generateStorageKey();
    await storage.write(storageKey, buffer);

    // 13. Create database row, with rollback on failure
    let document;
    try {
      document = await prisma.document.create({
        data: {
          eventId,
          title,
          category,
          vendorId: vendorId || null,
          originalFilename: sanitizeFilename(file.name),
          storageKey,
          mimeType: validation.mimeType!,
          sizeBytes: buffer.length,
          uploadedById: session.user.id,
        },
      });
    } catch (dbErr) {
      // Rollback: delete stored file if DB write fails
      await storage.delete(storageKey);
      throw dbErr;
    }

    // 14. AuditLog: category and size only (never filenames or contents)
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "DOCUMENT_UPLOADED",
        entityType: "DOCUMENT",
        entityId: document.id,
        metadata: {
          eventId,
          category: document.category,
          sizeBytes: document.sizeBytes,
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        document,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err as Error)?.message || "Failed to upload document" },
      { status: 500 }
    );
  }
}

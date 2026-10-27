import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { can, getUserEventRole } from "@/lib/permissions";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const { id: eventId, docId } = await params;

    // Rate limiting: 60 downloads per minute per IP
    const clientIp = getClientIp(req.headers);
    const rl = await checkRateLimit(`doc_dl:${clientIp}`, 60, 60_000);
    if (!rl.success) {
      return new NextResponse("Rate limit exceeded. Please wait a moment.", {
        status: 429,
      });
    }

    // 1. Authentication check: Return generic 404 if not authenticated
    const session = await auth();
    if (!session?.user?.id) {
      return new NextResponse("Not found", { status: 404 });
    }

    // 2. Lookup document
    const doc = await prisma.document.findFirst({
      where: { id: docId, eventId },
    });
    if (!doc) {
      return new NextResponse("Not found", { status: 404 });
    }

    // 3. Lookup event & verify membership
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });
    if (!event) {
      return new NextResponse("Not found", { status: 404 });
    }

    const role = getUserEventRole(session.user.id, event);
    if (!role) {
      // Non-members get generic 404 (do not reveal file existence)
      return new NextResponse("Not found", { status: 404 });
    }

    // 4. Permission check
    // OWNER and MANAGER: all documents
    // FINANCE: CONTRACT, INVOICE, AGREEMENT only
    // Others: denied -> generic 404
    const isAllowed = can(session.user, "document:download", {
      ...event,
      category: doc.category,
    });
    if (!isAllowed) {
      return new NextResponse("Not found", { status: 404 });
    }

    // 5. Check if file exists in storage
    const exists = await storage.exists(doc.storageKey);
    if (!exists) {
      return new NextResponse("Not found", { status: 404 });
    }

    // 6. Read buffer from storage provider
    const buffer = await storage.read(doc.storageKey);

    // 7. Configure secure headers
    const safeAsciiFilename = doc.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const encodedFilename = encodeURIComponent(doc.originalFilename);

    const isPreview =
      req.nextUrl.searchParams.get("preview") === "1" &&
      doc.mimeType.startsWith("image/");

    const disposition = isPreview
      ? `inline; filename="${safeAsciiFilename}"`
      : `attachment; filename="${safeAsciiFilename}"; filename*=UTF-8''${encodedFilename}`;

    const headers = new Headers();
    headers.set("Content-Disposition", disposition);
    headers.set("Content-Type", isPreview ? doc.mimeType : (doc.mimeType || "application/octet-stream"));
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "private, no-store");
    headers.set("Content-Length", buffer.length.toString());

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

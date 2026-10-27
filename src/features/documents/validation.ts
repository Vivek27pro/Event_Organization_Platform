import crypto from "crypto";
import path from "path";
import { env } from "@/lib/env";

export const MAX_UPLOAD_MB = env.MAX_UPLOAD_MB || 10;
export const MAX_FILE_SIZE_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const MAX_EVENT_FILES = 50;
export const MAX_EVENT_STORAGE_BYTES = 200 * 1024 * 1024; // 200 MB

export const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".docx",
  ".xlsx",
  ".txt",
  ".csv",
] as const;

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

/**
 * Sanitizes a user-supplied filename:
 * - Strips directory traversal and path separators
 * - Strips control characters
 * - Limits length to 150 characters while preserving extension
 */
export function sanitizeFilename(filename: string): string {
  if (!filename || typeof filename !== "string") {
    return "document";
  }

  // Remove directory separators / traversal
  let clean = filename.replace(/^.*[\\\/]/, "").trim();

  // Strip control characters (0x00 to 0x1F and 0x7F)
  clean = clean.replace(/[\x00-\x1F\x7F]/g, "");

  // Strip leading dots to prevent hidden files or traversal artifacts
  clean = clean.replace(/^\.+/, "");

  if (!clean) {
    return "document";
  }

  if (clean.length > 150) {
    const ext = path.extname(clean);
    const base = path.basename(clean, ext);
    const maxBaseLen = Math.max(1, 150 - ext.length);
    clean = base.slice(0, maxBaseLen) + ext;
  }

  return clean || "document";
}

/**
 * Generates an unguessable 32-character hex storage key.
 */
export function generateStorageKey(): string {
  return crypto.randomBytes(16).toString("hex");
}

export interface FileValidationResult {
  valid: boolean;
  mimeType?: AllowedMimeType;
  error?: string;
}

/**
 * Pure content validator checking magic bytes, structural integrity, and extension matching.
 * Rejects executables, SVGs, HTML, arbitrary archives, and disguised files.
 */
export function validateFileContent(
  buffer: Buffer,
  originalFilename: string
): FileValidationResult {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: "File is empty" };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${MAX_UPLOAD_MB} MB (${(buffer.length / (1024 * 1024)).toFixed(1)} MB)`,
    };
  }

  const cleanName = sanitizeFilename(originalFilename);
  const ext = path.extname(cleanName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext as AllowedExtension)) {
    return {
      valid: false,
      error: `File extension '${ext}' is not permitted. Allowed: PDF, PNG, JPG, WEBP, DOCX, XLSX, TXT, CSV`,
    };
  }

  // Check known executable signatures immediately
  // DOS / Windows PE executable: 'MZ' (0x4D, 0x5A)
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { valid: false, error: "Executable files (PE/EXE) are strictly rejected" };
  }
  // Linux ELF: 0x7F 'E' 'L' 'F'
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return { valid: false, error: "Executable files (ELF) are strictly rejected" };
  }
  // Mach-O (macOS executable)
  if (
    buffer.length >= 4 &&
    ((buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa && (buffer[3] === 0xce || buffer[3] === 0xcf)) ||
      (buffer[0] === 0xce && buffer[1] === 0xfa && buffer[2] === 0xed && buffer[3] === 0xfe) ||
      (buffer[0] === 0xcf && buffer[1] === 0xfa && buffer[2] === 0xed && buffer[3] === 0xfe) ||
      (buffer[0] === 0xca && buffer[1] === 0xfe && buffer[2] === 0xba && buffer[3] === 0xbe))
  ) {
    return { valid: false, error: "Executable files (Mach-O) are strictly rejected" };
  }

  // Check PDF signature: '%PDF-' (0x25, 0x50, 0x44, 0x46, 0x2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    if (ext !== ".pdf") {
      return {
        valid: false,
        error: `File has PDF content signature but extension is '${ext}'`,
      };
    }
    return { valid: true, mimeType: "application/pdf" };
  }

  // Check PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    if (ext !== ".png") {
      return {
        valid: false,
        error: `File has PNG content signature but extension is '${ext}'`,
      };
    }
    return { valid: true, mimeType: "image/png" };
  }

  // Check JPEG signature: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    if (ext !== ".jpg" && ext !== ".jpeg") {
      return {
        valid: false,
        error: `File has JPEG content signature but extension is '${ext}'`,
      };
    }
    return { valid: true, mimeType: "image/jpeg" };
  }

  // Check WEBP signature: 'RIFF' at 0..3 and 'WEBP' at 8..11
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    if (ext !== ".webp") {
      return {
        valid: false,
        error: `File has WEBP content signature but extension is '${ext}'`,
      };
    }
    return { valid: true, mimeType: "image/webp" };
  }

  // Check ZIP-based Office OpenXML documents (DOCX, XLSX)
  // ZIP signature: 'PK\x03\x04' (0x50, 0x4B, 0x03, 0x04)
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  ) {
    if (ext === ".docx") {
      // Must have Office OpenXML structure (e.g. '[Content_Types].xml' or 'word/')
      const rawString = buffer.toString("binary");
      const hasOpenXmlMarkers =
        rawString.includes("[Content_Types].xml") ||
        rawString.includes("word/") ||
        rawString.includes("_rels/.rels");
      if (!hasOpenXmlMarkers) {
        return {
          valid: false,
          error: "Invalid DOCX file structure: missing Office Open XML package headers",
        };
      }
      return {
        valid: true,
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
    }

    if (ext === ".xlsx") {
      // Must have Office OpenXML structure (e.g. '[Content_Types].xml' or 'xl/')
      const rawString = buffer.toString("binary");
      const hasOpenXmlMarkers =
        rawString.includes("[Content_Types].xml") ||
        rawString.includes("xl/") ||
        rawString.includes("_rels/.rels");
      if (!hasOpenXmlMarkers) {
        return {
          valid: false,
          error: "Invalid XLSX file structure: missing Office Open XML package headers",
        };
      }
      return {
        valid: true,
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }

    return {
      valid: false,
      error: `ZIP archives with extension '${ext}' are not permitted. Only valid .docx and .xlsx are allowed.`,
    };
  }

  // Check Plain Text and CSV files (.txt, .csv)
  if (ext === ".txt" || ext === ".csv") {
    // Binary check: reject null bytes
    if (buffer.includes(0x00)) {
      return {
        valid: false,
        error: `Binary / null bytes detected in ${ext.slice(1).toUpperCase()} file`,
      };
    }

    // Check control characters (outside \t 0x09, \n 0x0A, \r 0x0D)
    for (let i = 0; i < Math.min(buffer.length, 8192); i++) {
      const byte = buffer[i];
      if (
        (byte < 0x09 && byte !== 0x00) ||
        byte === 0x0b ||
        byte === 0x0c ||
        (byte >= 0x0e && byte <= 0x1f)
      ) {
        return {
          valid: false,
          error: `Non-printable binary control characters detected in ${ext.slice(1).toUpperCase()} file`,
        };
      }
    }

    // Check UTF-8 validity
    const text = buffer.toString("utf-8");
    if (text.includes("\uFFFD")) {
      return {
        valid: false,
        error: `Invalid UTF-8 encoding detected in ${ext.slice(1).toUpperCase()} file`,
      };
    }

    // Explicitly reject HTML, SVG, scripts disguised as text or CSV
    const lower = text.slice(0, 1000).toLowerCase().trim();
    if (
      lower.startsWith("<svg") ||
      lower.includes("<svg") ||
      lower.includes("image/svg+xml") ||
      lower.startsWith("<?xml") ||
      lower.startsWith("<!doctype html") ||
      lower.includes("<html") ||
      lower.includes("<script") ||
      lower.includes("<body")
    ) {
      return {
        valid: false,
        error: "SVG, HTML, and script tags are strictly prohibited",
      };
    }

    if (ext === ".csv") {
      return { valid: true, mimeType: "text/csv" };
    }
    return { valid: true, mimeType: "text/plain" };
  }

  // If none matched, the content does not match the extension or allowlist
  return {
    valid: false,
    error: `File content does not match allowed signatures for '${ext}'.`,
  };
}

/**
 * Safe Structured JSON Logger for Event Organization Platform (Phase 9C)
 *
 * Enforces strict PII and credential redaction:
 * - Redacts by key name (password, token, secret, email, phone, etc.)
 * - Redacts by pattern (emails, long tokens, auth headers)
 * - Outputs structured JSON lines for production log aggregators
 * - Never prints stack traces or secrets in production
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "newpassword",
  "currentpassword",
  "token",
  "accesstoken",
  "secret",
  "authsecret",
  "cronsecret",
  "authorization",
  "cookie",
  "cookies",
  "code",
  "ticketcode",
  "email",
  "buyeremail",
  "phone",
  "buyerphone",
  "key",
  "signature",
  "apikey",
  "creditcard",
  "cvv",
  "idempotencykey",
  "accesstokenhash",
  "invitetokenhash",
  "rsvptokenhash",
]);

// Patterns for string redaction
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const LONG_HEX_TOKEN_REGEX = /\b[a-f0-9]{32,64}\b/gi;
const BEARER_REGEX = /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const PHONE_REGEX = /(\+?\d{1,4}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g;

export function maskEmail(email: string): string {
  if (!email || typeof email !== "string") return "[REDACTED_EMAIL]";
  const parts = email.split("@");
  if (parts.length !== 2) return "[REDACTED_EMAIL]";
  const user = parts[0];
  const domain = parts[1];
  const maskedUser = user.length > 1 ? `${user[0]}***` : "*";
  const domainParts = domain.split(".");
  const maskedDomain = domainParts.length > 1 ? `${domainParts[0][0]}***.${domainParts.slice(1).join(".")}` : "d***.com";
  return `${maskedUser}@${maskedDomain}`;
}

export function redactString(str: string): string {
  if (!str || typeof str !== "string") return str;
  return str
    .replace(BEARER_REGEX, "Bearer [REDACTED]")
    .replace(EMAIL_REGEX, (match) => maskEmail(match))
    .replace(PHONE_REGEX, "[REDACTED_PHONE]")
    .replace(LONG_HEX_TOKEN_REGEX, "[REDACTED_TOKEN]");
}

export function redactValue(val: unknown, keyName?: string): unknown {
  if (val === null || val === undefined) return val;

  if (keyName && SENSITIVE_KEYS.has(keyName.toLowerCase().replace(/[-_]/g, ""))) {
    if (typeof val === "string" && val.includes("@")) {
      return maskEmail(val);
    }
    return "[REDACTED]";
  }

  if (typeof val === "string") {
    return redactString(val);
  }

  if (val instanceof Error) {
    const isProd = process.env.NODE_ENV === "production";
    return {
      name: val.name,
      message: redactString(val.message),
      // Suppress stack traces in production to prevent file path and logic leaks
      stack: isProd ? undefined : val.stack ? redactString(val.stack) : undefined,
    };
  }

  if (Array.isArray(val)) {
    return val.map((item) => redactValue(item));
  }

  if (typeof val === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      sanitized[k] = redactValue(v, k);
    }
    return sanitized;
  }

  return val;
}

class SafeLogger {
  private isProduction(): boolean {
    return process.env.NODE_ENV === "production";
  }

  private emit(level: LogLevel, message: string, meta?: Record<string, unknown> | Error | unknown) {
    const timestamp = new Date().toISOString();
    const cleanMessage = redactString(message);
    const cleanMeta = meta ? redactValue(meta) : undefined;

    const logEntry = {
      timestamp,
      level,
      message: cleanMessage,
      ...(cleanMeta && typeof cleanMeta === "object" && !(cleanMeta instanceof Error) ? cleanMeta : { data: cleanMeta }),
    };

    const formatted = JSON.stringify(logEntry);

    // Browser runtime handling
    if (typeof window !== "undefined" || !process.stderr) {
      if (level === "error") {
        console.error(formatted);
      } else if (level === "warn") {
        console.warn(formatted);
      } else {
        console.log(formatted);
      }
      return;
    }

    // Node.js server runtime handling
    if (level === "error") {
      process.stderr.write(formatted + "\n");
    } else if (level === "warn") {
      process.stderr.write(formatted + "\n");
    } else {
      process.stdout.write(formatted + "\n");
    }
  }

  debug(message: string, meta?: Record<string, unknown> | unknown) {
    if (this.isProduction()) return; // Don't emit verbose debug logs in production
    this.emit("debug", message, meta);
  }

  info(message: string, meta?: Record<string, unknown> | unknown) {
    this.emit("info", message, meta);
  }

  warn(message: string, meta?: Record<string, unknown> | unknown) {
    this.emit("warn", message, meta);
  }

  error(message: string, errorOrMeta?: Error | Record<string, unknown> | unknown, meta?: Record<string, unknown>) {
    let combinedMeta: Record<string, unknown> = {};
    if (errorOrMeta instanceof Error) {
      combinedMeta.error = redactValue(errorOrMeta);
      if (meta) {
        Object.assign(combinedMeta, meta);
      }
    } else if (typeof errorOrMeta === "object" && errorOrMeta !== null) {
      combinedMeta = { ...errorOrMeta };
      if (meta) {
        Object.assign(combinedMeta, meta);
      }
    } else if (errorOrMeta !== undefined) {
      combinedMeta.extra = errorOrMeta;
    }

    this.emit("error", message, combinedMeta);
  }

  /**
   * Log an error and return a safe random reference ID for user-facing error messages
   */
  errorWithRef(message: string, error?: unknown, meta?: Record<string, unknown>): string {
    const refId = `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    this.error(message, error, { ...meta, referenceId: refId });
    return refId;
  }
}

export const logger = new SafeLogger();

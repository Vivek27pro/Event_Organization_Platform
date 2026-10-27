import { logger } from "@/lib/logger";

export const KNOWN_INSECURE_SECRETS = new Set([
  "change-me-in-production",
  "dev-cron-secret-change-in-production",
  "dev-order-token-secret-change-in-production",
  "dev-rate-limit-salt-change-in-production",
  "your-secure-random-cron-secret",
  "super-secret-test-cron-token-123",
  "order-token-secret-salt-2026",
  "secret",
  "password",
  "12345678901234567890123456789012",
  "placeholder",
  "change-me",
]);

export interface EnvValidationResult {
  valid: boolean;
  errors: string[]; // List of variable names ONLY
  warnings: string[];
}

export function isSecretInsecure(secret?: string | null): boolean {
  if (!secret) return true;
  const trimmed = secret.trim();
  if (trimmed.length < 32) return true;
  if (KNOWN_INSECURE_SECRETS.has(trimmed.toLowerCase())) return true;
  if (/^(.)\1+$/.test(trimmed)) return true; // all repeating characters e.g. "aaaaaaaa..."
  return false;
}

export function validateEnv(rawEnv: Record<string, string | undefined>): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProd = rawEnv.NODE_ENV === "production";

  // 1. Database
  if (!rawEnv.DATABASE_URL || rawEnv.DATABASE_URL.trim() === "") {
    if (isProd) errors.push("DATABASE_URL");
    else warnings.push("DATABASE_URL");
  }

  // 2. Core Secrets: AUTH_SECRET, ORDER_TOKEN_SECRET, CRON_SECRET
  const authSecret = rawEnv.AUTH_SECRET;
  const orderSecret = rawEnv.ORDER_TOKEN_SECRET;
  const cronSecret = rawEnv.CRON_SECRET;

  if (isProd) {
    if (isSecretInsecure(authSecret)) errors.push("AUTH_SECRET");
    if (isSecretInsecure(orderSecret)) errors.push("ORDER_TOKEN_SECRET");
    if (isSecretInsecure(cronSecret)) errors.push("CRON_SECRET");

    // All three must be different from each other
    if (authSecret && orderSecret && authSecret === orderSecret) {
      if (!errors.includes("ORDER_TOKEN_SECRET")) errors.push("ORDER_TOKEN_SECRET");
    }
    if (authSecret && cronSecret && authSecret === cronSecret) {
      if (!errors.includes("CRON_SECRET")) errors.push("CRON_SECRET");
    }
    if (orderSecret && cronSecret && orderSecret === cronSecret) {
      if (!errors.includes("CRON_SECRET")) errors.push("CRON_SECRET");
    }
  } else {
    if (isSecretInsecure(authSecret)) warnings.push("AUTH_SECRET");
    if (isSecretInsecure(orderSecret)) warnings.push("ORDER_TOKEN_SECRET");
    if (isSecretInsecure(cronSecret)) warnings.push("CRON_SECRET");
  }

  // 3. URLs (Must be HTTPS in production)
  const siteUrl = rawEnv.NEXT_PUBLIC_SITE_URL;
  const authUrl = rawEnv.NEXTAUTH_URL || rawEnv.AUTH_URL;

  if (isProd) {
    if (!siteUrl || !siteUrl.startsWith("https://")) {
      errors.push("NEXT_PUBLIC_SITE_URL");
    }
    if (!authUrl || !authUrl.startsWith("https://")) {
      errors.push(rawEnv.AUTH_URL ? "AUTH_URL" : "NEXTAUTH_URL");
    }
  } else {
    if (siteUrl && !siteUrl.startsWith("http://") && !siteUrl.startsWith("https://")) {
      warnings.push("NEXT_PUBLIC_SITE_URL");
    }
  }

  // 4. Email Provider
  const emailProvider = (rawEnv.EMAIL_PROVIDER || "console").toLowerCase();
  if (isProd) {
    if (emailProvider === "console") {
      if (rawEnv.E2E_TEST !== "true") {
        errors.push("EMAIL_PROVIDER");
      }
    } else if (emailProvider === "test_outbox" && rawEnv.E2E_TEST === "true") {
      // Allowed for E2E tests in production mode
    } else if (emailProvider === "smtp") {
      if (!rawEnv.SMTP_HOST) errors.push("SMTP_HOST");
      if (!rawEnv.SMTP_PORT) errors.push("SMTP_PORT");
      if (!rawEnv.SMTP_USER && rawEnv.E2E_TEST !== "true") errors.push("SMTP_USER");
      if (!rawEnv.SMTP_PASSWORD && rawEnv.E2E_TEST !== "true") errors.push("SMTP_PASSWORD");
      if (!rawEnv.EMAIL_FROM) errors.push("EMAIL_FROM");
    } else {
      errors.push("EMAIL_PROVIDER");
    }
  }

  // 5. Storage Provider
  const storageProvider = (rawEnv.STORAGE_PROVIDER || "local").toLowerCase();
  if (storageProvider === "s3") {
    if (!rawEnv.S3_BUCKET) errors.push("S3_BUCKET");
    if (!rawEnv.S3_REGION) errors.push("S3_REGION");
    if (!rawEnv.S3_ACCESS_KEY_ID) errors.push("S3_ACCESS_KEY_ID");
    if (!rawEnv.S3_SECRET_ACCESS_KEY) errors.push("S3_SECRET_ACCESS_KEY");
  } else if (storageProvider !== "local") {
    errors.push("STORAGE_PROVIDER");
  }

  // 6. Rate Limiter Store
  const rateLimitStore = (rawEnv.RATE_LIMIT_STORE || "memory").toLowerCase();
  if (isProd) {
    if (rateLimitStore === "memory") {
      errors.push("RATE_LIMIT_STORE");
    } else if (rateLimitStore !== "postgres") {
      errors.push("RATE_LIMIT_STORE");
    }
  }

  // 7. Rate Limiter Salt
  const rateLimitSalt = rawEnv.RATE_LIMIT_SALT;
  if (isProd) {
    if (!rateLimitSalt || rateLimitSalt.length < 16 || KNOWN_INSECURE_SECRETS.has(rateLimitSalt.toLowerCase())) {
      errors.push("RATE_LIMIT_SALT");
    }
  } else if (!rateLimitSalt) {
    warnings.push("RATE_LIMIT_SALT");
  }

  // 8. Trusted Proxy Decided
  if (isProd && rawEnv.TRUSTED_PROXY === undefined) {
    errors.push("TRUSTED_PROXY");
  }

  return {
    valid: errors.length === 0,
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings)),
  };
}

// Global parsed config object
const rawEnv = process.env;
const validation = validateEnv(rawEnv);

const isNextBuild =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.env.npm_lifecycle_event === "build";

if (process.env.NODE_ENV === "production" && !validation.valid) {
  const badVars = validation.errors.join(", ");
  const errMsg = `FATAL: Invalid or insecure production configuration. Unsafe or missing variables: [${badVars}]`;
  if (isNextBuild) {
    logger.warn(`Build phase notice: Unsafe or missing production variables: [${badVars}]. Server startup will fail loudly if not configured.`);
  } else {
    // Fail loudly at runtime in production - NEVER expose secret values in logs
    logger.error(errMsg);
    throw new Error(errMsg);
  }
} else if (validation.warnings.length > 0 && process.env.NODE_ENV !== "test") {
  logger.warn(`Configuration notice: Using development defaults for [${validation.warnings.join(", ")}]`);
}

export const env = {
  NODE_ENV: (rawEnv.NODE_ENV || "development") as "development" | "production" | "test",
  DATABASE_URL: rawEnv.DATABASE_URL || "",
  DIRECT_URL: rawEnv.DIRECT_URL,
  AUTH_SECRET: rawEnv.AUTH_SECRET || "change-me-in-production-auth-secret-32-chars-long",
  ORDER_TOKEN_SECRET: rawEnv.ORDER_TOKEN_SECRET || rawEnv.AUTH_SECRET || "order-token-secret-salt-2026-must-be-32-chars",
  CRON_SECRET: rawEnv.CRON_SECRET || "dev-cron-secret-change-in-production",
  NEXT_PUBLIC_SITE_URL: rawEnv.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  NEXTAUTH_URL: rawEnv.NEXTAUTH_URL || rawEnv.AUTH_URL || "http://localhost:3000",
  NEXT_PUBLIC_CONTACT_EMAIL: rawEnv.NEXT_PUBLIC_CONTACT_EMAIL,

  // Email
  EMAIL_PROVIDER: (rawEnv.EMAIL_PROVIDER || "console") as "console" | "smtp",
  SMTP_HOST: rawEnv.SMTP_HOST || "localhost",
  SMTP_PORT: rawEnv.SMTP_PORT ? parseInt(rawEnv.SMTP_PORT, 10) : 1025,
  SMTP_SECURE: rawEnv.SMTP_SECURE === "true",
  SMTP_USER: rawEnv.SMTP_USER,
  SMTP_PASSWORD: rawEnv.SMTP_PASSWORD,
  EMAIL_FROM: rawEnv.EMAIL_FROM || "Event Platform <noreply@example.com>",

  // Storage
  STORAGE_PROVIDER: (rawEnv.STORAGE_PROVIDER || "local") as "local" | "s3",
  STORAGE_DIR: rawEnv.STORAGE_DIR || "./storage-data",
  MAX_UPLOAD_MB: Math.min(10, Math.max(1, parseInt(rawEnv.MAX_UPLOAD_MB || "10", 10))),
  S3_ENDPOINT: rawEnv.S3_ENDPOINT,
  S3_REGION: rawEnv.S3_REGION || "us-east-1",
  S3_BUCKET: rawEnv.S3_BUCKET || "",
  S3_ACCESS_KEY_ID: rawEnv.S3_ACCESS_KEY_ID || "",
  S3_SECRET_ACCESS_KEY: rawEnv.S3_SECRET_ACCESS_KEY || "",
  S3_FORCE_PATH_STYLE: rawEnv.S3_FORCE_PATH_STYLE === "true" || rawEnv.S3_FORCE_PATH_STYLE === "1",

  // Rate Limiting
  RATE_LIMIT_STORE: (rawEnv.RATE_LIMIT_STORE || "memory") as "memory" | "postgres",
  RATE_LIMIT_SALT: rawEnv.RATE_LIMIT_SALT || "dev-rate-limit-salt-change-in-production",
  TRUSTED_PROXY: rawEnv.TRUSTED_PROXY === "true" || rawEnv.TRUSTED_PROXY === "1",
};

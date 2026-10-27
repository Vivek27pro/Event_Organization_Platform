import crypto from "crypto";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { rateLimiter } from "@/lib/rate-limit";
import {
  sanitizeSubject,
  verificationEmailTemplate,
  passwordResetEmailTemplate,
  guestInvitationEmailTemplate,
  orderConfirmationEmailTemplate,
  ticketLookupEmailTemplate,
  teamInviteEmailTemplate,
} from "@/lib/email-templates";

export interface SendMailParams {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  eventId?: string;
}

export interface SendMailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  refId?: string;
}

export interface EmailProvider {
  send(params: SendMailParams): Promise<SendMailResult>;
}

/**
 * Masks an email address for safe logging: e.g. "alexander@example.com" -> "a***@e***.com"
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) return "***@***.***";
  const [local, domain] = email.trim().split("@");
  const localMasked = local.length > 0 ? `${local[0]}***` : "***";
  const domainParts = domain.split(".");
  const domainFirst = domainParts[0];
  const domainMasked = domainFirst.length > 0 ? `${domainFirst[0]}***` : "***";
  const tld = domainParts.length > 1 ? domainParts.slice(1).join(".") : "com";
  return `${localMasked}@${domainMasked}.${tld}`;
}

/**
 * Validates an email address for single recipient and absence of header injection characters.
 */
export function validateEmailAddress(address: string): boolean {
  if (!address || typeof address !== "string") return false;
  const trimmed = address.trim();

  // Reject CRLF header injection
  if (/[\r\n]/.test(trimmed)) return false;

  // Reject multiple addresses separated by commas or semicolons
  if (trimmed.includes(",") || trimmed.includes(";")) return false;

  // RFC 5322 compatible regex for single clean address
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return emailRegex.test(trimmed);
}

/**
 * ConsoleEmailProvider (Development Only)
 * Prints formatted messages to terminal console. Refuses to run in production.
 */
export class ConsoleEmailProvider implements EmailProvider {
  constructor() {
    if (process.env.NODE_ENV === "production" || env.NODE_ENV === "production") {
      throw new Error("ConsoleEmailProvider is strictly forbidden in production. Configure SMTP_HOST and EMAIL_PROVIDER=smtp.");
    }
  }

  async send(params: SendMailParams): Promise<SendMailResult> {
    if (process.env.NODE_ENV === "production" || env.NODE_ENV === "production") {
      return { success: false, error: "ConsoleEmailProvider forbidden in production" };
    }

    const masked = maskEmail(params.to);
    console.log(`\n================== [DEV EMAIL CONSOLE] ==================`);
    console.log(`To:       ${params.to} (${masked})`);
    console.log(`Subject:  ${params.subject}`);
    console.log(`Content:\n${params.text}`);
    console.log(`=========================================================\n`);

    try {
      const { recordTestEmail } = await import("@/lib/test-email-outbox");
      recordTestEmail(params);
    } catch {
      // ignore
    }

    return { success: true, messageId: `console-${Date.now()}` };
  }
}

/**
 * SmtpEmailProvider (Production and Mailpit local testing)
 * Connects to generic SMTP with a strict 10s timeout, header injection protections,
 * and plain-text fallback.
 */
export class SmtpEmailProvider implements EmailProvider {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth:
        env.SMTP_USER && env.SMTP_PASSWORD
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASSWORD,
            }
          : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  }

  async send(params: SendMailParams): Promise<SendMailResult> {
    const fromAddress = params.from || env.EMAIL_FROM;
    const cleanSubject = sanitizeSubject(params.subject);

    const info = await this.transporter.sendMail({
      from: fromAddress,
      to: params.to.trim(),
      subject: cleanSubject,
      text: params.text,
      html: params.html,
    });

    return {
      success: true,
      messageId: info.messageId,
    };
  }
}

/**
 * TestOutboxEmailProvider (E2E Test Runner)
 * Silently records sent emails to the test outbox without printing secrets to stdout.
 */
export class TestOutboxEmailProvider implements EmailProvider {
  async send(params: SendMailParams): Promise<SendMailResult> {
    try {
      const { recordTestEmail } = await import("@/lib/test-email-outbox");
      recordTestEmail(params);
    } catch {
      // ignore
    }
    return { success: true, messageId: `test-outbox-${Date.now()}` };
  }
}

// Factory instantiation
export function createEmailProvider(): EmailProvider {
  if (env.EMAIL_PROVIDER === "smtp") {
    return new SmtpEmailProvider();
  }
  if (process.env.EMAIL_PROVIDER === "test_outbox" || process.env.E2E_TEST === "true") {
    return new TestOutboxEmailProvider();
  }
  return new ConsoleEmailProvider();
}

let activeProvider: EmailProvider | null = null;
export function getEmailProvider(): EmailProvider {
  if (!activeProvider) {
    activeProvider = createEmailProvider();
  }
  return activeProvider;
}

export function setEmailProviderForTest(provider: EmailProvider | null): void {
  activeProvider = provider;
}

function getAppBaseUrl(): string {
  return env.NEXT_PUBLIC_SITE_URL || env.NEXTAUTH_URL || "http://localhost:3000";
}

/**
 * Universal safe email sender.
 * Enforces recipient rate limits (5/hr), event rate limits (100/hr),
 * address validation, safe error suppression, and non-personal logging.
 */
export async function sendEmailSafe(params: SendMailParams): Promise<SendMailResult> {
  const refId = crypto.randomBytes(6).toString("hex");
  const normalizedTo = params.to.trim().toLowerCase();
  const maskedTo = maskEmail(normalizedTo);

  // 1. Recipient Address Validation
  if (!validateEmailAddress(normalizedTo)) {
    logger.warn("Email rejected: invalid recipient address format", { refId, maskedTo });
    return { success: false, error: "Invalid recipient address", refId };
  }

  // 2. Sender Address Validation (if explicitly supplied)
  if (params.from && !params.from.includes("<") && !validateEmailAddress(params.from)) {
    logger.warn("Email rejected: invalid sender address format", { refId });
    return { success: false, error: "Invalid sender address", refId };
  }

  // 3. Rate Limit: 5 emails per recipient per hour
  const rcptLimit = await rateLimiter.check(`email-rcpt:${normalizedTo}`, 5, 3600, { failClosed: true });
  if (!rcptLimit.allowed) {
    logger.warn("Email rate limit exceeded for recipient", { refId, maskedTo });
    return { success: false, error: "Recipient rate limit exceeded", refId };
  }

  // 4. Rate Limit: 100 emails per event per hour
  if (params.eventId) {
    const eventLimit = await rateLimiter.check(`email-event:${params.eventId}`, 100, 3600, { failClosed: true });
    if (!eventLimit.allowed) {
      logger.warn("Email rate limit exceeded for event", { refId, eventId: params.eventId });
      return { success: false, error: "Event email quota exceeded", refId };
    }
  }

  // 5. Provider Dispatch with safe error suppression
  try {
    const provider = getEmailProvider();
    const result = await provider.send(params);
    logger.info("Email dispatched successfully", {
      refId,
      maskedTo,
      subjectLength: params.subject.length,
      hasHtml: !!params.html,
      messageId: result.messageId,
    });
    return { success: true, messageId: result.messageId, refId };
  } catch (error) {
    logger.error("Email delivery failed", {
      refId,
      maskedTo,
      error: error instanceof Error ? error.message : String(error),
    });
    // Never leak error or roll back callers
    return { success: false, error: "Delivery failed", refId };
  }
}

// ---------------------------------------------------------------------------
// High-level API implementations (Preserves existing signatures)
// ---------------------------------------------------------------------------

export async function sendVerificationEmail(email: string, rawToken: string): Promise<void> {
  const verifyUrl = `${getAppBaseUrl()}/verify-email?token=${rawToken}`;
  const tpl = verificationEmailTemplate(verifyUrl);
  await sendEmailSafe({
    to: email,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
  });
}

export async function sendPasswordResetEmail(email: string, rawToken: string): Promise<void> {
  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${rawToken}`;
  const tpl = passwordResetEmailTemplate(resetUrl);
  await sendEmailSafe({
    to: email,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
  });
}

export async function sendGuestInvitationEmail(
  email: string,
  guestName: string,
  eventName: string,
  rawToken: string,
  eventId?: string
): Promise<void> {
  const rsvpUrl = `${getAppBaseUrl()}/rsvp/${rawToken}`;
  const tpl = guestInvitationEmailTemplate({ guestName, eventName, rsvpUrl });
  await sendEmailSafe({
    to: email,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
    eventId,
  });
}

export async function sendOrderConfirmationEmail(params: {
  buyerEmail: string;
  buyerName: string;
  eventName: string;
  rawToken: string;
  ticketCount: number;
  ticketLinks?: Array<{ code: string; typeName?: string; holderName?: string }>;
  eventId?: string;
}): Promise<void> {
  const confirmationUrl = `${getAppBaseUrl()}/orders/${params.rawToken}`;
  const links = params.ticketLinks?.map((t) => ({
    ...t,
    url: `${getAppBaseUrl()}/t/${t.code}`,
  }));

  const tpl = orderConfirmationEmailTemplate({
    buyerName: params.buyerName,
    eventName: params.eventName,
    confirmationUrl,
    ticketCount: params.ticketCount,
    ticketLinks: links,
  });

  await sendEmailSafe({
    to: params.buyerEmail,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
    eventId: params.eventId,
  });
}

export async function sendTicketLookupEmail(params: {
  email: string;
  rawToken: string;
  ticketCount?: number;
}): Promise<void> {
  const lookupUrl = `${getAppBaseUrl()}/my-tickets/${params.rawToken}`;
  const tpl = ticketLookupEmailTemplate({ lookupUrl, ticketCount: params.ticketCount });
  await sendEmailSafe({
    to: params.email,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
  });
}

export async function sendTeamInviteEmail(params: {
  email: string;
  eventName: string;
  inviterName: string;
  role: string;
  rawToken: string;
  eventId?: string;
}): Promise<void> {
  const inviteUrl = `${getAppBaseUrl()}/invite/${params.rawToken}`;
  const tpl = teamInviteEmailTemplate({
    inviterName: params.inviterName,
    eventName: params.eventName,
    role: params.role,
    inviteUrl,
  });

  await sendEmailSafe({
    to: params.email,
    subject: tpl.subject,
    text: tpl.text,
    html: tpl.html,
    eventId: params.eventId,
  });
}

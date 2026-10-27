/**
 * Email templates for Event Organization Platform.
 * All dynamic parameters are HTML-escaped.
 * Every template includes both HTML and plain-text alternatives.
 * Zero external images, zero tracking pixels, zero link shorteners.
 */

export function escapeHtml(unsafe: string | number | boolean | null | undefined): string {
  if (unsafe === null || unsafe === undefined) return "";
  const str = String(unsafe);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function sanitizeSubject(subject: string): string {
  // Strip CR and LF to prevent header injection
  return subject.replace(/[\r\n]+/g, " ").trim();
}

export interface EmailRenderOutput {
  subject: string;
  text: string;
  html: string;
}

function baseHtmlLayout(title: string, contentHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; color: #18181b; margin: 0; padding: 24px; }
    .container { max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px; padding: 32px; }
    .header { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #f4f4f5; }
    .header h1 { font-size: 20px; font-weight: 700; margin: 0; color: #09090b; }
    .content { font-size: 15px; line-height: 1.6; color: #3f3f46; margin-bottom: 28px; }
    .btn { display: inline-block; background-color: #18181b; color: #ffffff !important; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; margin: 16px 0; }
    .link-box { background: #f4f4f5; border: 1px solid #e4e4e7; padding: 12px; border-radius: 6px; word-break: break-all; font-family: monospace; font-size: 13px; margin-top: 12px; color: #27272a; }
    .footer { font-size: 12px; color: #71717a; border-top: 1px solid #f4f4f5; padding-top: 20px; margin-top: 28px; }
    .footer p { margin: 4px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Event Organization Platform</h1>
    </div>
    <div class="content">
      ${contentHtml}
    </div>
    <div class="footer">
      <p>This is an automated notification from Event Organization Platform.</p>
      <p>If you did not request this email, you can safely ignore it.</p>
    </div>
  </div>
</body>
</html>`;
}

export function verificationEmailTemplate(verifyUrl: string): EmailRenderOutput {
  const subject = "Verify your account email";
  const text = `Verify your Event Organization Platform account\n\nPlease open this link to verify your email address:\n${verifyUrl}\n\nThis verification link expires in 24 hours.\n\nIf you did not create this account, please ignore this email.`;
  const html = baseHtmlLayout(
    "Verify your email",
    `<p>Hello,</p>
     <p>Thank you for creating an account on Event Organization Platform. Please verify your email address by clicking the button below:</p>
     <p><a href="${escapeHtml(verifyUrl)}" class="btn">Verify Email Address</a></p>
     <p>Or paste this URL into your browser:</p>
     <div class="link-box">${escapeHtml(verifyUrl)}</div>
     <p style="margin-top: 16px; font-size: 13px; color: #71717a;">This link expires in 24 hours.</p>`
  );

  return { subject, text, html };
}

export function passwordResetEmailTemplate(resetUrl: string): EmailRenderOutput {
  const subject = "Reset your platform password";
  const text = `Reset your password\n\nWe received a request to reset your password. Use the link below to set a new password:\n${resetUrl}\n\nThis link expires in 1 hour.\n\nIf you did not request a password reset, you can safely ignore this email.`;
  const html = baseHtmlLayout(
    "Reset your password",
    `<p>Hello,</p>
     <p>We received a request to reset your password. Click the button below to choose a new password:</p>
     <p><a href="${escapeHtml(resetUrl)}" class="btn">Reset Password</a></p>
     <p>Or paste this URL into your browser:</p>
     <div class="link-box">${escapeHtml(resetUrl)}</div>
     <p style="margin-top: 16px; font-size: 13px; color: #71717a;">This link expires in 1 hour. If you didn't request this, no action is needed.</p>`
  );

  return { subject, text, html };
}

export function guestInvitationEmailTemplate(params: {
  guestName: string;
  eventName: string;
  rsvpUrl: string;
}): EmailRenderOutput {
  const safeGuest = escapeHtml(params.guestName);
  const safeEvent = escapeHtml(params.eventName);
  const subject = `You're invited to ${sanitizeSubject(params.eventName)}`;
  const text = `Hello ${params.guestName},\n\nYou have been invited to ${params.eventName}.\n\nPlease let us know if you can attend by using this RSVP link:\n${params.rsvpUrl}\n\nWe hope to see you there!`;
  const html = baseHtmlLayout(
    `Invitation: ${params.eventName}`,
    `<p>Hello ${safeGuest},</p>
     <p>You have been personally invited to attend <strong>${safeEvent}</strong>.</p>
     <p><a href="${escapeHtml(params.rsvpUrl)}" class="btn">RSVP Now</a></p>
     <p>Or copy this link to respond:</p>
     <div class="link-box">${escapeHtml(params.rsvpUrl)}</div>`
  );

  return { subject, text, html };
}

export function orderConfirmationEmailTemplate(params: {
  buyerName: string;
  eventName: string;
  confirmationUrl: string;
  ticketCount: number;
  ticketLinks?: Array<{ code: string; typeName?: string; holderName?: string; url: string }>;
}): EmailRenderOutput {
  const safeBuyer = escapeHtml(params.buyerName);
  const safeEvent = escapeHtml(params.eventName);
  const subject = `Order Confirmed: ${sanitizeSubject(params.eventName)}`;

  let text = `Hello ${params.buyerName},\n\nYour order for ${params.eventName} (${params.ticketCount} ticket${params.ticketCount === 1 ? "" : "s"}) has been confirmed.\n\nView your order details here:\n${params.confirmationUrl}\n`;
  if (params.ticketLinks && params.ticketLinks.length > 0) {
    text += `\nYour Digital Tickets:\n`;
    params.ticketLinks.forEach((t, i) => {
      text += `Ticket #${i + 1} (${t.typeName || "Admission"} - ${t.holderName || "Attendee"}): ${t.url}\n`;
    });
  }

  let ticketsHtml = "";
  if (params.ticketLinks && params.ticketLinks.length > 0) {
    ticketsHtml = `
      <h3 style="font-size: 15px; margin-top: 24px; margin-bottom: 8px;">Your Digital Passes</h3>
      <ul style="padding-left: 20px; margin: 0;">
        ${params.ticketLinks
          .map(
            (t, i) =>
              `<li style="margin-bottom: 8px;">
                <strong>#${i + 1} ${escapeHtml(t.typeName || "Admission")}</strong> (${escapeHtml(t.holderName || "Attendee")}):
                <a href="${escapeHtml(t.url)}" style="color: #2563eb; text-decoration: underline;">View Digital Pass</a>
              </li>`
          )
          .join("")}
      </ul>
    `;
  }

  const html = baseHtmlLayout(
    `Order Confirmed: ${params.eventName}`,
    `<p>Hello ${safeBuyer},</p>
     <p>Thank you for your purchase! Your order for <strong>${safeEvent}</strong> (${params.ticketCount} ticket${params.ticketCount === 1 ? "" : "s"}) is confirmed.</p>
     <p><a href="${escapeHtml(params.confirmationUrl)}" class="btn">View Order &amp; Receipt</a></p>
     ${ticketsHtml}
     <p style="margin-top: 20px; font-size: 13px; color: #71717a;">You can access and update attendee names anytime before the event using your order link.</p>`
  );

  return { subject, text, html };
}

export function ticketLookupEmailTemplate(params: {
  lookupUrl: string;
  ticketCount?: number;
}): EmailRenderOutput {
  const subject = "Your event ticket access link";
  const countText = params.ticketCount !== undefined ? `We found ${params.ticketCount} active ticket(s) linked to your email.\n\n` : "";
  const text = `Access your tickets\n\n${countText}Open this secure link to view and manage your tickets:\n${params.lookupUrl}\n\nThis access link expires in 30 minutes.`;
  const html = baseHtmlLayout(
    "Access your tickets",
    `<p>Hello,</p>
     <p>${params.ticketCount !== undefined ? `We found <strong>${params.ticketCount}</strong> ticket(s) associated with your email.` : "Here is your ticket access link."}</p>
     <p><a href="${escapeHtml(params.lookupUrl)}" class="btn">View My Tickets</a></p>
     <p>Or paste this URL into your browser:</p>
     <div class="link-box">${escapeHtml(params.lookupUrl)}</div>
     <p style="margin-top: 16px; font-size: 13px; color: #71717a;">This link is single-use and expires in 30 minutes.</p>`
  );

  return { subject, text, html };
}

export function teamInviteEmailTemplate(params: {
  inviterName: string;
  eventName: string;
  role: string;
  inviteUrl: string;
}): EmailRenderOutput {
  const safeInviter = escapeHtml(params.inviterName);
  const safeEvent = escapeHtml(params.eventName);
  const safeRole = escapeHtml(params.role);
  const subject = `Invitation to join ${sanitizeSubject(params.eventName)} team`;
  const text = `Hello,\n\n${params.inviterName} has invited you to join the team for ${params.eventName} with the role of ${params.role}.\n\nAccept your invitation here:\n${params.inviteUrl}\n\nThis invitation link expires in 7 days.`;
  const html = baseHtmlLayout(
    `Team Invitation: ${params.eventName}`,
    `<p>Hello,</p>
     <p><strong>${safeInviter}</strong> has invited you to join the team for <strong>${safeEvent}</strong> as a <strong>${safeRole}</strong>.</p>
     <p><a href="${escapeHtml(params.inviteUrl)}" class="btn">Accept Team Invitation</a></p>
     <p>Or copy this link to accept:</p>
     <div class="link-box">${escapeHtml(params.inviteUrl)}</div>
     <p style="margin-top: 16px; font-size: 13px; color: #71717a;">This invitation expires in 7 days.</p>`
  );

  return { subject, text, html };
}

import fs from "fs";
import path from "path";
import type { SendMailParams } from "@/lib/email";

const OUTBOX_FILE = path.join(process.cwd(), ".test-emails.json");
const inMemoryOutbox: SendMailParams[] = [];

export function recordTestEmail(params: SendMailParams): void {
  inMemoryOutbox.push(params);
  try {
    let list: Array<SendMailParams & { sentAt?: string }> = [];
    if (fs.existsSync(OUTBOX_FILE)) {
      list = JSON.parse(fs.readFileSync(OUTBOX_FILE, "utf-8"));
    }
    list.push({ ...params, sentAt: new Date().toISOString() });
    fs.writeFileSync(OUTBOX_FILE, JSON.stringify(list, null, 2), "utf-8");
  } catch {
    // ignore
  }
}

export function getTestOutbox(): SendMailParams[] {
  if (fs.existsSync(OUTBOX_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(OUTBOX_FILE, "utf-8"));
    } catch {
      return inMemoryOutbox;
    }
  }
  return inMemoryOutbox;
}

export function clearTestOutbox(): void {
  inMemoryOutbox.length = 0;
  if (fs.existsSync(OUTBOX_FILE)) {
    try {
      fs.unlinkSync(OUTBOX_FILE);
    } catch {
      // ignore
    }
  }
}

/**
 * Searches for an email matching recipient and optional subject substring.
 * Tries Mailpit API on localhost:8025 first, falls back to file-based outbox.
 */
export async function findTestEmail(
  to: string,
  subjectPattern?: string
): Promise<{ text: string; html?: string; subject: string } | null> {
  // 1. Try Mailpit API
  try {
    const res = await fetch("http://localhost:8025/api/v1/messages", {
      signal: AbortSignal.timeout(1000),
    });
    if (res.ok) {
      const data = await res.json();
      interface MailpitRecipient {
        Address: string;
      }
      interface MailpitMsg {
        ID: string;
        Subject?: string;
        To?: MailpitRecipient[];
      }
      const messages: MailpitMsg[] = data.messages || [];
      const match = messages.find(
        (m: MailpitMsg) =>
          m.To &&
          m.To.some((recipient: MailpitRecipient) => recipient.Address.toLowerCase() === to.toLowerCase()) &&
          (!subjectPattern || (m.Subject && m.Subject.includes(subjectPattern)))
      );
      if (match) {
        const detailRes = await fetch(`http://localhost:8025/api/v1/message/${match.ID}`);
        if (detailRes.ok) {
          const detail = await detailRes.json();
          return {
            text: detail.Text || "",
            html: detail.HTML || "",
            subject: match.Subject || "",
          };
        }
      }
    }
  } catch {
    // Mailpit not active, fall through to file outbox
  }

  // 2. Fall back to file/memory outbox
  const outbox = getTestOutbox();
  const found = [...outbox].reverse().find(
    (m) =>
      m.to.toLowerCase() === to.toLowerCase() &&
      (!subjectPattern || m.subject.includes(subjectPattern))
  );

  return found
    ? {
        text: found.text,
        html: found.html,
        subject: found.subject,
      }
    : null;
}

/**
 * Extracts a link URL (e.g. /verify-email?token=... or /reset-password?token=...) from email content.
 */
export function extractLinkFromEmail(email: { text: string; html?: string }, pathSubstring: string): string | null {
  const allContent = (email.html || "") + "\n" + email.text;
  const regex = new RegExp(`https?://[^\\s"'<>]+${pathSubstring}[^\\s"'<>]*`, "i");
  const match = allContent.match(regex);
  if (match) {
    return match[0];
  }
  // Try relative link
  const relRegex = new RegExp(`/[^\\s"'<>]*${pathSubstring}[^\\s"'<>]*`, "i");
  const relMatch = allContent.match(relRegex);
  return relMatch ? relMatch[0] : null;
}

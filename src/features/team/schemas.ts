import { z } from "zod";

export const TEAM_ASSIGNABLE_ROLES = [
  "MANAGER",
  "FINANCE",
  "GUEST_MANAGER",
  "VOLUNTEER",
] as const;

export type TeamAssignableRole = (typeof TEAM_ASSIGNABLE_ROLES)[number];

export const CreateInviteSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(255, "Email address is too long"),
  role: z.enum(TEAM_ASSIGNABLE_ROLES, {
    message: "Please select a valid role (Manager, Finance, Guest Manager, or Volunteer)",
  }),
});

export type CreateInviteInput = z.infer<typeof CreateInviteSchema>;

export const ResendInviteSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  inviteId: z.string().min(1, "Invite ID is required"),
});

export type ResendInviteInput = z.infer<typeof ResendInviteSchema>;

export const RevokeInviteSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  inviteId: z.string().min(1, "Invite ID is required"),
});

export type RevokeInviteInput = z.infer<typeof RevokeInviteSchema>;

export const UpdateMemberRoleSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  memberId: z.string().min(1, "Member ID is required"),
  role: z.enum(TEAM_ASSIGNABLE_ROLES, {
    message: "Please select a valid role",
  }),
});

export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleSchema>;

export const RemoveMemberSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  memberId: z.string().min(1, "Member ID is required"),
});

export type RemoveMemberInput = z.infer<typeof RemoveMemberSchema>;

export const AcceptInviteSchema = z.object({
  token: z.string().trim().min(32, "Invalid invitation token format"),
});

export type AcceptInviteInput = z.infer<typeof AcceptInviteSchema>;

/**
 * Validates that a return URL is strictly a relative internal path.
 * Rejects open redirect attacks such as //evil.com, https://evil.com, javascript:...
 */
export function isValidReturnUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  const trimmed = url.trim();

  // Must begin with single slash
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return false;
  }

  // Reject protocol specifications (e.g. /http:, /javascript:)
  if (/^\/[a-zA-Z0-9+.-]+:/.test(trimmed)) {
    return false;
  }

  // Reject control characters or newlines
  if (/[\r\n\t]/.test(trimmed)) {
    return false;
  }

  return true;
}

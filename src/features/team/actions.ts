"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { sendTeamInviteEmail } from "@/lib/email";
import {
  dispatchNotification,
  handleMemberRemovedNotifications,
} from "@/features/notifications/service";
import {
  CreateInviteSchema,
  ResendInviteSchema,
  RevokeInviteSchema,
  UpdateMemberRoleSchema,
  RemoveMemberSchema,
  AcceptInviteSchema,
  CreateInviteInput,
  ResendInviteInput,
  RevokeInviteInput,
  UpdateMemberRoleInput,
  RemoveMemberInput,
} from "./schemas";

export interface CreateInviteResult {
  success: boolean;
  error?: string;
  inviteLink?: string;
  invite?: {
    id: string;
    role: string;
    emailNormalized: string;
    expiresAt: Date;
  };
}

/**
 * Creates and dispatches a team member invitation.
 * Strictly restricted to event OWNER.
 */
export async function createEventInviteAction(
  input: CreateInviteInput
): Promise<CreateInviteResult> {
  try {
    const sessionUser = await requireUser();
    const validated = CreateInviteSchema.parse(input);

    const event = await prisma.event.findUnique({
      where: { id: validated.eventId },
      include: {
        owner: { select: { id: true, email: true, name: true } },
        members: {
          include: {
            user: { select: { id: true, email: true } },
          },
        },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "team:manage", event)) {
      return { success: false, error: "Unauthorized: Only the event owner can manage the team." };
    }

    if (event.status === "CANCELLED" || event.status === "COMPLETED") {
      return {
        success: false,
        error: `Cannot invite team members to a ${event.status.toLowerCase()} event.`,
      };
    }

    const emailNormalized = validated.email.trim().toLowerCase();

    // Rule: The OWNER can never be invited
    if (event.owner.email.toLowerCase() === emailNormalized) {
      return {
        success: false,
        error: "The event owner cannot be invited as a team member.",
      };
    }

    // Rule: An email that is already a member cannot be invited
    const isAlreadyMember = event.members.some(
      (m) => m.user.email.toLowerCase() === emailNormalized
    );
    if (isAlreadyMember) {
      return {
        success: false,
        error: "This user is already a member of this event.",
      };
    }

    // Rule: Cap of maximum 20 members plus pending invites per event
    const activeMembersCount = event.members.length;
    const pendingInvitesCount = await prisma.eventInvite.count({
      where: {
        eventId: event.id,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    });

    if (activeMembersCount + pendingInvitesCount >= 20) {
      return {
        success: false,
        error: "Maximum team capacity reached (20 total members and pending invites).",
      };
    }

    // Rule: Only one PENDING invite per (eventId, emailNormalized)
    const existingPending = await prisma.eventInvite.findFirst({
      where: {
        eventId: event.id,
        emailNormalized,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    });

    if (existingPending) {
      return {
        success: false,
        error: "A pending invitation already exists for this email. You can resend or revoke it.",
      };
    }

    // Generate secure 32+ character URL-safe random token
    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invite = await prisma.eventInvite.create({
      data: {
        eventId: event.id,
        emailNormalized,
        role: validated.role,
        tokenHash,
        expiresAt,
        invitedById: sessionUser.id,
        status: "PENDING",
      },
    });

    // Send email simulation
    await sendTeamInviteEmail({
      email: emailNormalized,
      eventName: event.name,
      inviterName: sessionUser.name || "Event Organizer",
      role: validated.role,
      rawToken,
    });

    // Audit log (Field names and role only — NEVER log the email address!)
    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "team.member_invited",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          role: validated.role,
          inviteId: invite.id,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${event.id}/settings`);
    } catch {}

    return {
      success: true,
      inviteLink: `/invite/${rawToken}`,
      invite: {
        id: invite.id,
        role: invite.role,
        emailNormalized: invite.emailNormalized,
        expiresAt: invite.expiresAt,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create team invitation",
    };
  }
}

/**
 * Resends an existing team invite by generating a fresh token and extending expiry.
 * Invalidates the previous invite link.
 */
export async function resendEventInviteAction(
  input: ResendInviteInput
): Promise<{ success: boolean; error?: string; inviteLink?: string }> {
  try {
    const sessionUser = await requireUser();
    const validated = ResendInviteSchema.parse(input);

    const event = await prisma.event.findUnique({
      where: { id: validated.eventId },
      include: { owner: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "team:manage", event)) {
      return { success: false, error: "Unauthorized: Only the event owner can manage invites." };
    }

    if (event.status === "CANCELLED" || event.status === "COMPLETED") {
      return {
        success: false,
        error: `Cannot resend invites for a ${event.status.toLowerCase()} event.`,
      };
    }

    const invite = await prisma.eventInvite.findFirst({
      where: {
        id: validated.inviteId,
        eventId: validated.eventId,
      },
    });

    if (!invite) {
      return { success: false, error: "Invitation not found" };
    }

    // Generate new secure token and extend expiry by 7 days
    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.eventInvite.update({
      where: { id: invite.id },
      data: {
        tokenHash,
        expiresAt,
        status: "PENDING",
      },
    });

    await sendTeamInviteEmail({
      email: invite.emailNormalized,
      eventName: event.name,
      inviterName: sessionUser.name || "Event Organizer",
      role: invite.role,
      rawToken,
    });

    // Audit log (Field names and IDs only — zero email logging)
    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "team.invite_resent",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          inviteId: invite.id,
          role: invite.role,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${event.id}/settings`);
    } catch {}

    return {
      success: true,
      inviteLink: `/invite/${rawToken}`,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to resend invitation",
    };
  }
}

/**
 * Revokes a pending team invite.
 */
export async function revokeEventInviteAction(
  input: RevokeInviteInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireUser();
    const validated = RevokeInviteSchema.parse(input);

    const event = await prisma.event.findUnique({
      where: { id: validated.eventId },
      include: { owner: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "team:manage", event)) {
      return { success: false, error: "Unauthorized: Only the event owner can manage invites." };
    }

    const invite = await prisma.eventInvite.findFirst({
      where: {
        id: validated.inviteId,
        eventId: validated.eventId,
      },
    });

    if (!invite) {
      return { success: false, error: "Invitation not found" };
    }

    await prisma.eventInvite.update({
      where: { id: invite.id },
      data: {
        status: "REVOKED",
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "team.invite_revoked",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          inviteId: invite.id,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${event.id}/settings`);
    } catch {}

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to revoke invitation",
    };
  }
}

/**
 * Updates a member's role.
 * OWNER can never be changed or demoted.
 */
export async function updateMemberRoleAction(
  input: UpdateMemberRoleInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireUser();
    const validated = UpdateMemberRoleSchema.parse(input);

    const event = await prisma.event.findUnique({
      where: { id: validated.eventId },
      include: { owner: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "team:manage", event)) {
      return { success: false, error: "Unauthorized: Only the event owner can modify team roles." };
    }

    const member = await prisma.eventMember.findUnique({
      where: { id: validated.memberId },
    });

    if (!member || member.eventId !== validated.eventId) {
      return { success: false, error: "Member not found" };
    }

    // Rule: The OWNER can never be demoted or have their role altered
    if (member.role === "OWNER" || member.userId === event.ownerId) {
      return {
        success: false,
        error: "The event owner cannot be demoted or modified.",
      };
    }

    const oldRole = member.role;
    await prisma.eventMember.update({
      where: { id: member.id },
      data: {
        role: validated.role,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "team.role_changed",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          memberId: member.id,
          oldRole,
          newRole: validated.role,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${event.id}/settings`);
    } catch {}

    void dispatchNotification("MEMBER_ROLE_CHANGED", {
      eventId: event.id,
      eventName: event.name,
      affectedUserId: member.userId,
      newRole: validated.role,
    });

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update member role",
    };
  }
}

/**
 * Removes a member from the event.
 * Open tasks assigned to the member stay in the event but become unassigned.
 */
export async function removeMemberAction(
  input: RemoveMemberInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireUser();
    const validated = RemoveMemberSchema.parse(input);

    const event = await prisma.event.findUnique({
      where: { id: validated.eventId },
      include: { owner: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "team:manage", event)) {
      return { success: false, error: "Unauthorized: Only the event owner can remove team members." };
    }

    const member = await prisma.eventMember.findUnique({
      where: { id: validated.memberId },
    });

    if (!member || member.eventId !== validated.eventId) {
      return { success: false, error: "Member not found" };
    }

    // Rule: The OWNER can never be removed
    if (member.role === "OWNER" || member.userId === event.ownerId) {
      return {
        success: false,
        error: "The event owner cannot be removed from the event.",
      };
    }

    // In one transaction: unassign open tasks and remove membership
    await prisma.$transaction(async (tx) => {
      // Unassign all open tasks assigned to this user in this event
      await tx.task.updateMany({
        where: {
          eventId: event.id,
          assigneeId: member.userId,
          status: { not: "COMPLETED" },
        },
        data: {
          assigneeId: null,
        },
      });

      await tx.eventMember.delete({
        where: { id: member.id },
      });
    });

    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "team.member_removed",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          memberId: member.id,
          role: member.role,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${event.id}/settings`);
      revalidatePath(`/dashboard/events/${event.id}/tasks`);
    } catch {}

    void handleMemberRemovedNotifications(event.id, member.userId, event.name);

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to remove team member",
    };
  }
}

/**
 * Accepts an invitation.
 * Executed by the invited user after authenticating and verifying their email.
 */
export async function acceptEventInviteAction(
  rawToken: string
): Promise<{ success: boolean; error?: string; eventId?: string }> {
  try {
    const sessionUser = await requireUser();
    const validated = AcceptInviteSchema.parse({ token: rawToken });

    // Fetch user from DB to verify emailVerifiedAt
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, email: true, emailVerifiedAt: true },
    });

    if (!dbUser || !dbUser.emailVerifiedAt) {
      return {
        success: false,
        error: "You must verify your email address before accepting event team invitations.",
      };
    }

    const tokenHash = crypto.createHash("sha256").update(validated.token).digest("hex");

    // Execute atomic acceptance in a transaction
    const eventId = await prisma.$transaction(async (tx) => {
      const invite = await tx.eventInvite.findUnique({
        where: { tokenHash },
        include: { event: true },
      });

      if (
        !invite ||
        invite.status !== "PENDING" ||
        new Date(invite.expiresAt).getTime() <= Date.now()
      ) {
        throw new Error("Invite not valid");
      }

      // Verify email match case-insensitively
      if (invite.emailNormalized.toLowerCase() !== dbUser.email.toLowerCase()) {
        throw new Error("The logged-in account does not match this invitation.");
      }

      if (invite.event.status === "CANCELLED") {
        throw new Error("This event has been cancelled.");
      }

      // Atomic conditional update to prevent double-accept race conditions
      const updated = await tx.eventInvite.updateMany({
        where: {
          id: invite.id,
          status: "PENDING",
        },
        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      });

      if (updated.count === 0) {
        throw new Error("Invite not valid");
      }

      // Add or update EventMember
      await tx.eventMember.upsert({
        where: {
          eventId_userId: {
            eventId: invite.eventId,
            userId: dbUser.id,
          },
        },
        update: {
          role: invite.role,
        },
        create: {
          eventId: invite.eventId,
          userId: dbUser.id,
          role: invite.role,
        },
      });

      return invite.eventId;
    });

    // Audit log (Field names and role only — zero email logging)
    await prisma.auditLog.create({
      data: {
        userId: dbUser.id,
        action: "team.invite_accepted",
        entityType: "Event",
        entityId: eventId,
        metadata: {
          userId: dbUser.id,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${eventId}/settings`);
      revalidatePath(`/dashboard/events`);
    } catch {}

    void dispatchNotification("INVITE_ACCEPTED", {
      eventId,
      affectedUserId: dbUser.id,
    });

    return { success: true, eventId };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to accept invitation",
    };
  }
}

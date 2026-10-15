"use client";

import { useState, useTransition } from "react";
import { ROLE_CAPABILITIES_DISPLAY } from "@/lib/permissions";
import {
  createEventInviteAction,
  resendEventInviteAction,
  revokeEventInviteAction,
  updateMemberRoleAction,
  removeMemberAction,
} from "@/features/team/actions";
import { TeamAssignableRole } from "@/features/team/schemas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Shield,
  UserPlus,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  AlertTriangle,
  Loader2,
  Info,
  ChevronDown,
  ChevronUp,
  Clock,
  Mail,
  UserX,
} from "lucide-react";

export interface TeamMemberItem {
  id: string;
  userId: string;
  role: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
}

export interface PendingInviteItem {
  id: string;
  emailNormalized: string;
  role: string;
  status: string;
  createdAt: Date | string;
  expiresAt: Date | string;
}

interface TeamManagementCardProps {
  eventId: string;
  isOwner: boolean;
  ownerId: string;
  eventStatus: string;
  members: TeamMemberItem[];
  pendingInvites: PendingInviteItem[];
}

const ROLES = [
  {
    value: "MANAGER",
    label: "Manager",
    desc: "Can manage tasks, schedule, forms, documents, tickets, customize theme, and check in attendees.",
  },
  {
    value: "FINANCE",
    label: "Finance",
    desc: "Can view and manage vendors, budget plans, expenses, contracts, invoices, and view tickets.",
  },
  {
    value: "GUEST_MANAGER",
    label: "Guest Manager",
    desc: "Can manage guests, import CSVs, send RSVPs, view forms, view tickets, and check in attendees.",
  },
  {
    value: "VOLUNTEER",
    label: "Volunteer",
    desc: "Can view tasks/schedule, update assigned tasks, and scan/check in tickets at the door.",
  },
] as const;

function isInviteExpired(expiresAt: Date | string): boolean {
  return new Date(expiresAt).getTime() <= Date.now();
}

export function TeamManagementCard({
  eventId,
  isOwner,
  ownerId,
  eventStatus,
  members: initialMembers,
  pendingInvites: initialPendingInvites,
}: TeamManagementCardProps) {
  const [members, setMembers] = useState(initialMembers);
  const [pendingInvites, setPendingInvites] = useState(initialPendingInvites);

  // Invite form state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"MANAGER" | "FINANCE" | "GUEST_MANAGER" | "VOLUNTEER">("VOLUNTEER");
  const [createdInviteLink, setCreatedInviteLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Edit role state
  const [editingMember, setEditingMember] = useState<TeamMemberItem | null>(null);
  const [newRole, setNewRole] = useState<"MANAGER" | "FINANCE" | "GUEST_MANAGER" | "VOLUNTEER">("VOLUNTEER");

  // Remove member state
  const [removingMember, setRemovingMember] = useState<TeamMemberItem | null>(null);

  // Revoke invite state
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);

  // Permissions table toggle
  const [showPermissionsTable, setShowPermissionsTable] = useState(false);

  // Feedback states
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalTeamCount = members.length + pendingInvites.length;
  const isCapReached = totalTeamCount >= 20;
  const isEventClosed = eventStatus === "CANCELLED" || eventStatus === "COMPLETED";

  function handleCopy(text: string) {
    const fullUrl = `${window.location.origin}${text}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail || isCapReached || isEventClosed) return;

    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await createEventInviteAction({
        eventId,
        email: inviteEmail,
        role: inviteRole,
      });

      if (!result.success) {
        setError(result.error || "Failed to create invitation");
        return;
      }

      if (result.invite) {
        setPendingInvites((prev) => [
          ...prev,
          {
            id: result.invite!.id,
            emailNormalized: result.invite!.emailNormalized,
            role: result.invite!.role,
            status: "PENDING",
            createdAt: new Date(),
            expiresAt: result.invite!.expiresAt,
          },
        ]);
      }

      setCreatedInviteLink(result.inviteLink || null);
      setInviteEmail("");
      setSuccess("Team invitation link generated successfully!");
    });
  }

  function handleResendInvite(inviteId: string) {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await resendEventInviteAction({ eventId, inviteId });
      if (!result.success) {
        setError(result.error || "Failed to resend invitation");
        return;
      }

      setCreatedInviteLink(result.inviteLink || null);
      setSuccess("Invitation resent with a fresh link and extended 7-day expiration!");
    });
  }

  function handleRevokeInvite(inviteId: string) {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await revokeEventInviteAction({ eventId, inviteId });
      if (!result.success) {
        setError(result.error || "Failed to revoke invitation");
        return;
      }

      setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId));
      setRevokingInviteId(null);
      setSuccess("Invitation revoked successfully.");
    });
  }

  function handleUpdateRole() {
    if (!editingMember) return;
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await updateMemberRoleAction({
        eventId,
        memberId: editingMember.id,
        role: newRole,
      });

      if (!result.success) {
        setError(result.error || "Failed to update member role");
        return;
      }

      setMembers((prev) =>
        prev.map((m) => (m.id === editingMember.id ? { ...m, role: newRole } : m))
      );
      setEditingMember(null);
      setSuccess("Member role updated successfully.");
    });
  }

  function handleRemoveMember() {
    if (!removingMember) return;
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await removeMemberAction({
        eventId,
        memberId: removingMember.id,
      });

      if (!result.success) {
        setError(result.error || "Failed to remove member");
        return;
      }

      setMembers((prev) => prev.filter((m) => m.id !== removingMember.id));
      setRemovingMember(null);
      setSuccess("Member removed. Their assigned tasks remain in the event but are now unassigned.");
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>Team & Collaborators</span>
              </CardTitle>
              <CardDescription>
                Invite event organizers, coordinators, and check-in door volunteers
              </CardDescription>
            </div>

            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs py-1 px-2.5">
                {totalTeamCount} / 20 Members & Invites
              </Badge>

              {isOwner && (
                <Button
                  size="sm"
                  onClick={() => {
                    setShowInviteModal(true);
                    setCreatedInviteLink(null);
                    setError(null);
                    setSuccess(null);
                  }}
                  disabled={isCapReached || isEventClosed}
                  className="gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Invite Member</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-lg flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs rounded-lg flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Newly Generated Invite Link Card (Displayed once for convenience) */}
          {createdInviteLink && (
            <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    <span>Invitation Link Generated</span>
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    This link is shown here once for your convenience. An invitation email was also dispatched to the recipient.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy(createdInviteLink)}
                  className="text-xs gap-1.5 shrink-0"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? "Copied!" : "Copy Link"}</span>
                </Button>
              </div>
              <div className="bg-background/80 border border-border px-3 py-1.5 rounded-lg font-mono text-xs text-muted-foreground break-all select-all">
                {typeof window !== "undefined" ? window.location.origin : ""}{createdInviteLink}
              </div>
            </div>
          )}

          {/* Active Members Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Members ({members.length})
            </h3>
            <div className="divide-y divide-border border border-border/80 rounded-xl overflow-hidden bg-card/40">
              {members.map((member) => {
                const isMemberOwner = member.role === "OWNER" || member.userId === ownerId;

                return (
                  <div
                    key={member.id}
                    className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                        {member.user.name?.[0]?.toUpperCase() || member.user.email[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {member.user.name || "Nameless User"}
                          {isMemberOwner && (
                            <span className="text-xs text-muted-foreground ml-1.5 font-normal">
                              (Event Creator)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{member.user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                      <Badge
                        variant={isMemberOwner ? "default" : "outline"}
                        className="flex items-center gap-1 text-xs"
                      >
                        <Shield className="h-3 w-3" />
                        <span>{member.role}</span>
                      </Badge>

                      {isOwner && !isMemberOwner && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => {
                              setEditingMember(member);
                              setNewRole(member.role as TeamAssignableRole);
                            }}
                          >
                            Change Role
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setRemovingMember(member)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Invitations Table */}
          {pendingInvites.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Invitations ({pendingInvites.length})
              </h3>
              <div className="divide-y divide-border border border-border/80 rounded-xl overflow-hidden bg-card/40">
                {pendingInvites.map((invite) => {
                  const isExpired = isInviteExpired(invite.expiresAt);

                  return (
                    <div
                      key={invite.id}
                      className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{invite.emailNormalized}</span>
                          <Badge variant="outline" className="text-[11px] py-0">
                            {invite.role}
                          </Badge>
                          {isExpired ? (
                            <Badge variant="destructive" className="text-[10px] py-0">
                              Expired
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] py-0 text-amber-500 bg-amber-500/10 border-amber-500/20">
                              <Clock className="h-2.5 w-2.5 mr-1" />
                              Pending
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground text-[11px]">
                          Invited {new Date(invite.createdAt).toLocaleDateString()} · Expires{" "}
                          {new Date(invite.expiresAt).toLocaleDateString()}
                        </p>
                      </div>

                      {isOwner && (
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => handleResendInvite(invite.id)}
                            disabled={isPending}
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Resend</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setRevokingInviteId(invite.id)}
                            disabled={isPending}
                          >
                            <span>Revoke</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* What can each role do? collapsible table */}
          <div className="pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowPermissionsTable(!showPermissionsTable)}
              className="w-full flex items-center justify-between py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-primary" />
                <span>What can each role do? (Permission Matrix)</span>
              </span>
              {showPermissionsTable ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showPermissionsTable && (
              <div className="mt-3 border border-border/80 rounded-xl overflow-x-auto bg-card/60">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
                      <th className="py-2.5 px-3">Area / Feature</th>
                      <th className="py-2.5 px-2">Owner</th>
                      <th className="py-2.5 px-2">Manager</th>
                      <th className="py-2.5 px-2">Finance</th>
                      <th className="py-2.5 px-2">Guest Manager</th>
                      <th className="py-2.5 px-2">Volunteer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {ROLE_CAPABILITIES_DISPLAY.map((item, idx) => (
                      <tr key={idx} className="hover:bg-muted/20 transition-colors">
                        <td className="py-2 px-3 font-medium text-foreground">
                          {item.feature}
                          <span className="block text-[10px] text-muted-foreground">{item.category}</span>
                        </td>
                        <td className="py-2 px-2 text-foreground/90">{item.roles.OWNER}</td>
                        <td className="py-2 px-2 text-foreground/90">{item.roles.MANAGER}</td>
                        <td className="py-2 px-2 text-foreground/90">{item.roles.FINANCE}</td>
                        <td className="py-2 px-2 text-foreground/90">{item.roles.GUEST_MANAGER}</td>
                        <td className="py-2 px-2 text-foreground/90">{item.roles.VOLUNTEER}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Invite Modal Dialog */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-primary" />
                <span>Invite Team Member</span>
              </h3>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setShowInviteModal(false)}
              >
                ✕
              </Button>
            </div>

            <form onSubmit={handleCreateInvite} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="inviteEmail" className="text-xs">
                  Email Address
                </Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="collaborator@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                  className="text-sm"
                />
                <p className="text-[11px] text-muted-foreground">
                  The recipient must register or log in with this exact email to accept.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Role</Label>
                <div className="space-y-2">
                  {ROLES.map((r) => (
                    <label
                      key={r.value}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        inviteRole === r.value
                          ? "border-primary bg-primary/5 text-foreground"
                          : "border-border hover:bg-muted/40 text-muted-foreground"
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={r.value}
                        checked={inviteRole === r.value}
                        onChange={() => setInviteRole(r.value)}
                        className="mt-0.5"
                      />
                      <div className="space-y-0.5">
                        <span className="font-semibold block text-foreground">{r.label}</span>
                        <span className="text-[11px] leading-tight block">{r.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowInviteModal(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || !inviteEmail}>
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Send Invitation"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Role Dialog */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-foreground">
              Change Role for {editingMember.user.name || editingMember.user.email}
            </h3>

            <div className="space-y-2">
              {ROLES.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    newRole === r.value
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border hover:bg-muted/40 text-muted-foreground"
                  }`}
                >
                  <input
                    type="radio"
                    name="editRole"
                    value={r.value}
                    checked={newRole === r.value}
                    onChange={() => setNewRole(r.value)}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <span className="font-semibold block text-foreground">{r.label}</span>
                    <span className="text-[11px] leading-tight block">{r.desc}</span>
                  </div>
                </label>
              ))}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingMember(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleUpdateRole} disabled={isPending}>
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save Role"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation Dialog */}
      {removingMember && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-destructive">
              <div className="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center">
                <UserX className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-foreground">Remove Team Member?</h3>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to remove{" "}
              <strong className="text-foreground">{removingMember.user.name || removingMember.user.email}</strong>?{" "}
              They will immediately lose access to this event workspace.
            </p>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs rounded-xl flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Any open tasks assigned to this member will remain in the event but become <strong>unassigned</strong>.
              </span>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRemovingMember(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRemoveMember}
                disabled={isPending}
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Confirm Remove"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Invite Confirmation Dialog */}
      {revokingInviteId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-foreground">Revoke Invitation?</h3>
            <p className="text-xs text-muted-foreground">
              This will immediately invalidate the invitation link. The recipient will not be able to join using it.
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRevokingInviteId(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleRevokeInvite(revokingInviteId)}
                disabled={isPending}
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Revoke"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

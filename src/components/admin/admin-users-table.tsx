"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminConfirmDialog } from "@/components/admin/admin-confirm-dialog";
import { disableUserAction, enableUserAction } from "@/features/admin/actions";
import {
  CheckCircle2,
  Clock,
  Shield,
  UserX,
  UserCheck,
} from "lucide-react";

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  globalRole: string;
  emailVerifiedAt: Date | string | null;
  disabledAt: Date | string | null;
  disabledReason: string | null;
  createdAt: Date | string;
  eventsCount: number;
}

interface AdminUsersTableProps {
  users: AdminUserRow[];
  currentAdminId: string;
}

export function AdminUsersTable({ users, currentAdminId }: AdminUsersTableProps) {
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [actionType, setActionType] = useState<"disable" | "enable" | null>(null);

  const handleOpenAction = (user: AdminUserRow, type: "disable" | "enable") => {
    setSelectedUser(user);
    setActionType(type);
  };

  const handleClose = () => {
    setSelectedUser(null);
    setActionType(null);
  };

  return (
    <>
      {/* Mobile Card List (< sm screens) */}
      <div className="grid grid-cols-1 gap-3 sm:hidden">
        {users.map((u) => {
          const isSelf = u.id === currentAdminId;
          const isAdmin = u.globalRole === "ADMIN";
          const isDisabled = Boolean(u.disabledAt);

          return (
            <div
              key={u.id}
              className="p-4 rounded-xl border border-border bg-card space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">
                      {u.name || "Unnamed"}
                    </span>
                    {isAdmin && (
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-primary/40 text-primary">
                        ADMIN
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground break-all">{u.email}</p>
                </div>
                {isDisabled ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Disabled
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                    Active
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground pt-1 border-t border-border/60">
                <div>
                  <span className="text-[11px] block text-muted-foreground/80">Verified</span>
                  {u.emailVerifiedAt ? (
                    <span className="text-emerald-500 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Yes
                    </span>
                  ) : (
                    <span className="text-amber-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" /> No
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-[11px] block text-muted-foreground/80">Events Owned</span>
                  <span className="font-medium text-foreground">{u.eventsCount}</span>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-2 border-t border-border/60 flex justify-end">
                {isDisabled ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 px-3 text-xs"
                    onClick={() => handleOpenAction(u, "enable")}
                  >
                    <UserCheck className="h-3.5 w-3.5 mr-1 text-emerald-500" />
                    Re-enable
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 px-3 text-xs text-destructive hover:bg-destructive/10"
                    disabled={isSelf || isAdmin}
                    title={
                      isSelf
                        ? "You cannot disable your own admin account"
                        : isAdmin
                        ? "Admin accounts cannot be disabled from the panel; demote via script first"
                        : undefined
                    }
                    onClick={() => handleOpenAction(u, "disable")}
                  >
                    <UserX className="h-3.5 w-3.5 mr-1" />
                    Disable
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop / Tablet Table (>= sm screens) */}
      <div className="hidden sm:block overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm" role="table">
          <thead className="bg-muted/50 text-xs uppercase font-semibold text-muted-foreground border-b border-border">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Verified</th>
              <th className="px-4 py-3">Events</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {users.map((u) => {
              const isSelf = u.id === currentAdminId;
              const isAdmin = u.globalRole === "ADMIN";
              const isDisabled = Boolean(u.disabledAt);

              return (
                <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{u.name || "Unnamed"}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <Badge variant="outline" className="text-xs border-primary/40 text-primary flex items-center gap-1 w-fit">
                        <Shield className="h-3 w-3" />
                        ADMIN
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">USER</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.emailVerifiedAt ? (
                      <Badge variant="outline" className="text-xs text-emerald-500 border-emerald-500/30 flex items-center gap-1 w-fit">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-amber-500 border-amber-500/30 flex items-center gap-1 w-fit">
                        <Clock className="h-3 w-3" />
                        Pending
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground font-medium">
                    {u.eventsCount}
                  </td>
                  <td className="px-4 py-3">
                    {isDisabled ? (
                      <Badge variant="destructive" className="text-xs">
                        Disabled
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                        Active
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isDisabled ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs min-h-[36px]"
                        onClick={() => handleOpenAction(u, "enable")}
                      >
                        <UserCheck className="h-3.5 w-3.5 mr-1 text-emerald-500" />
                        Re-enable
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 min-h-[36px]"
                        disabled={isSelf || isAdmin}
                        title={
                          isSelf
                            ? "You cannot disable your own admin account"
                            : isAdmin
                            ? "Admin accounts cannot be disabled from the panel; demote via script first"
                            : undefined
                        }
                        onClick={() => handleOpenAction(u, "disable")}
                      >
                        <UserX className="h-3.5 w-3.5 mr-1" />
                        Disable
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Confirmation Dialog */}
      {selectedUser && actionType === "disable" && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Disable Account: ${selectedUser.name || selectedUser.email}`}
          description={`Disabling this user revokes active sessions immediately and prevents future logins. Public events and purchases created beforehand will remain intact.`}
          actionLabel="Disable Account"
          variant="destructive"
          reasonPlaceholder="Specify the administrative violation (e.g. Terms of Service abuse, spam report confirmation)..."
          onConfirm={async (reason) => {
            return await disableUserAction(selectedUser.id, reason);
          }}
        />
      )}

      {selectedUser && actionType === "enable" && (
        <AdminConfirmDialog
          isOpen={true}
          onOpenChange={(open) => !open && handleClose()}
          title={`Re-enable Account: ${selectedUser.name || selectedUser.email}`}
          description={`Restores platform access and allows the user to log in and manage their events again.`}
          actionLabel="Re-enable Account"
          variant="default"
          reasonPlaceholder="State the justification for restoration (e.g. Identity verified, false positive appeal resolved)..."
          onConfirm={async (reason) => {
            return await enableUserAction(selectedUser.id, reason);
          }}
        />
      )}
    </>
  );
}

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { FileText, Shield, Clock } from "lucide-react";

export default async function AdminAuditLogPage() {
  await requireAdmin();

  const logs = await prisma.auditLog.findMany({
    where: {
      action: { startsWith: "ADMIN_" },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl w-full">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <FileText className="h-6 w-6 text-primary" />
          <span>Platform Audit Log</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Immutable ledger of the latest 200 administrative actions, reason justifications, and timestamps.
        </p>
      </div>

      {logs.length === 0 ? (
        <div className="h-64 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
          <FileText className="h-10 w-10 mb-3 opacity-30" />
          <p className="text-base font-semibold text-foreground">No administrative actions logged yet</p>
          <p className="text-xs max-w-sm mt-1">
            Actions performed in the admin panel or create-admin script will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const metadata = log.metadata as Record<string, unknown> | null;
            const reason =
              typeof metadata?.reason === "string"
                ? metadata.reason
                : metadata?.categoryName
                ? `Category: ${metadata.categoryName}`
                : metadata?.newName
                ? `Renamed to: ${metadata.newName}`
                : null;

            return (
              <div
                key={log.id}
                className="p-4 rounded-xl border border-border bg-card space-y-2 hover:border-primary/30 transition-colors shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="font-mono text-xs border-primary/40 text-primary">
                      {log.action}
                    </Badge>
                    <span className="text-xs font-semibold text-muted-foreground">
                      Target: <span className="text-foreground">{log.entityType} ({log.entityId.slice(0, 10)}...)</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                {reason && (
                  <div className="text-xs bg-muted/40 p-2.5 rounded-lg border border-border/60 text-foreground">
                    <span className="font-semibold text-muted-foreground mr-1.5">Justification:</span>
                    <span>{reason}</span>
                  </div>
                )}

                <div className="text-[11px] text-muted-foreground pt-1 flex items-center gap-2">
                  <Shield className="h-3 w-3 text-primary" />
                  <span>
                    Executed by: <span className="font-medium text-foreground">{log.user?.name || log.userId || "System CLI"}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

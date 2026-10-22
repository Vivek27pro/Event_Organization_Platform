"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { quickUpdateTaskStatusAction } from "@/features/tasks/actions";
import { TaskStatus } from "@prisma/client";
import {
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
} from "lucide-react";

export interface DashboardTaskItemProps {
  task: {
    id: string;
    title: string;
    status: TaskStatus;
    deadline: Date | string | null;
    priority: string;
    eventId: string;
    eventName: string;
    isOverdue?: boolean;
  };
  canChangeStatus: boolean;
}

export function DashboardTaskItem({ task, canChangeStatus }: DashboardTaskItemProps) {
  const [currentStatus, setCurrentStatus] = useState<TaskStatus>(task.status);
  const [loading, setLoading] = useState(false);

  const isOverdue = Boolean(task.isOverdue && currentStatus !== "COMPLETED");

  const handleStatusChange = async (newStatus: TaskStatus) => {
    if (loading || newStatus === currentStatus) return;
    setLoading(true);
    const prev = currentStatus;
    setCurrentStatus(newStatus);

    try {
      const res = await quickUpdateTaskStatusAction({
        taskId: task.id,
        eventId: task.eventId,
        status: newStatus,
      });
      if (!res.success) {
        setCurrentStatus(prev);
        alert(res.error || "Failed to update status");
      }
    } catch {
      setCurrentStatus(prev);
    } finally {
      setLoading(false);
    }
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case "URGENT":
        return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Urgent</Badge>;
      case "HIGH":
        return <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/30 px-1.5 py-0">High</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3.5 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/dashboard/events/${task.eventId}/tasks`}
            className="text-sm font-semibold text-foreground hover:text-primary transition-colors hover:underline truncate"
          >
            {task.title}
          </Link>
          {getPriorityBadge(task.priority)}
          {isOverdue && (
            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Overdue
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{task.eventName}</span>
          <span>•</span>
          {task.deadline ? (
            <span className={isOverdue ? "text-destructive font-medium" : ""}>
              Due {new Date(task.deadline).toLocaleDateString()}
            </span>
          ) : (
            <span>No deadline</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
        {canChangeStatus ? (
          <div className="flex items-center gap-1.5">
            {currentStatus === "TODO" && (
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => handleStatusChange("IN_PROGRESS")}
                className="h-8 text-xs min-h-[36px]"
              >
                {loading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Start Task
              </Button>
            )}
            {currentStatus === "IN_PROGRESS" && (
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => handleStatusChange("COMPLETED")}
                className="h-8 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 min-h-[36px]"
              >
                {loading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                Complete
              </Button>
            )}
            {currentStatus === "TODO" && (
              <Button
                size="sm"
                variant="ghost"
                disabled={loading}
                onClick={() => handleStatusChange("COMPLETED")}
                className="h-8 text-xs text-muted-foreground hover:text-emerald-500 min-h-[36px]"
                title="Mark Completed"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ) : (
          <Badge variant="outline" className="text-xs">
            {currentStatus}
          </Badge>
        )}

        <Button
          size="icon"
          variant="ghost"
          asChild
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          title="Open in Event Tasks"
        >
          <Link href={`/dashboard/events/${task.eventId}/tasks`}>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createTaskAction, updateTaskAction } from "@/features/tasks/actions";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { Loader2 } from "lucide-react";

export interface TaskItem {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  deadline: Date | string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assignee?: { id: string; name: string | null; email: string } | null;
}

export interface EventMemberOption {
  userId: string;
  role: string;
  name: string | null;
  email: string;
}

interface TaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  taskToEdit?: TaskItem | null;
  members: EventMemberOption[];
}

export function TaskDialog({
  open,
  onOpenChange,
  eventId,
  taskToEdit,
  members,
}: TaskDialogProps) {
  const router = useRouter();
  const [title, setTitle] = useState(taskToEdit?.title || "");
  const [description, setDescription] = useState(taskToEdit?.description || "");
  const [assigneeId, setAssigneeId] = useState(taskToEdit?.assigneeId || "");
  const [deadline, setDeadline] = useState(
    taskToEdit?.deadline
      ? new Date(taskToEdit.deadline).toISOString().slice(0, 16)
      : ""
  );
  const [priority, setPriority] = useState<TaskPriority>(
    taskToEdit?.priority || TaskPriority.MEDIUM
  );
  const [status, setStatus] = useState<TaskStatus>(
    taskToEdit?.status || TaskStatus.TODO
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state if taskToEdit changes
  const isEditing = Boolean(taskToEdit);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Task title is required");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (isEditing && taskToEdit) {
        const res = await updateTaskAction({
          taskId: taskToEdit.id,
          eventId,
          title: title.trim(),
          description: description.trim() || null,
          assigneeId: assigneeId || null,
          deadline: deadline ? new Date(deadline).toISOString() : null,
          priority,
          status,
        });

        if (!res.success) {
          setError(res.error || "Failed to update task");
          setIsLoading(false);
          return;
        }
      } else {
        const res = await createTaskAction({
          eventId,
          title: title.trim(),
          description: description.trim() || null,
          assigneeId: assigneeId || null,
          deadline: deadline ? new Date(deadline).toISOString() : null,
          priority,
          status,
        });

        if (!res.success) {
          setError(res.error || "Failed to create task");
          setIsLoading(false);
          return;
        }
      }

      onOpenChange(false);
      router.refresh();
    } catch {
      setError("An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Task" : "Create New Task"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update task details, deadline, assignee, and priority."
                : "Add an actionable task to your event checklist."}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="p-3 my-2 text-sm text-destructive bg-destructive/10 rounded-lg">
              {error}
            </div>
          )}

          <div className="space-y-4 py-4">
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Title *</Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Finalize catering menu"
                required
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide task instructions or details..."
                rows={3}
              />
            </div>

            {/* Assignee & Deadline Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="task-assignee">Assignee</Label>
                <select
                  id="task-assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">Unassigned</option>
                  {members.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.name || member.email} ({member.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-deadline">Deadline</Label>
                <Input
                  id="task-deadline"
                  type="datetime-local"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>

            {/* Priority & Status Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Priority</Label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value={TaskPriority.LOW}>Low</option>
                  <option value={TaskPriority.MEDIUM}>Medium</option>
                  <option value={TaskPriority.HIGH}>High</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-status">Status</Label>
                <select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value={TaskStatus.TODO}>To Do</option>
                  <option value={TaskStatus.IN_PROGRESS}>In Progress</option>
                  <option value={TaskStatus.COMPLETED}>Completed</option>
                </select>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Task"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

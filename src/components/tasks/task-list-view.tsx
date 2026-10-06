"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TaskDialog, type TaskItem, type EventMemberOption } from "./task-dialog";
import { TaskDeleteDialog } from "./task-delete-dialog";
import { quickUpdateTaskStatusAction } from "@/features/tasks/actions";
import { isTaskOverdue } from "@/features/events/attention";
import { TaskPriority, TaskStatus, EventRole } from "@prisma/client";
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  User,
  Calendar,
  Loader2,
  X,
  ListTodo,
} from "lucide-react";

interface TaskListViewProps {
  eventId: string;
  tasks: TaskItem[];
  members: EventMemberOption[];
  currentUserId: string;
  currentUserRole: EventRole;
}

export function TaskListView({
  eventId,
  tasks,
  members,
  currentUserId,
  currentUserRole,
}: TaskListViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL query params or defaults
  const initialOverdue = searchParams.get("overdue") === "true";
  const initialStatus = searchParams.get("status")?.toUpperCase() || "ALL";

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(
    ["ALL", "TODO", "IN_PROGRESS", "COMPLETED"].includes(initialStatus)
      ? initialStatus
      : "ALL"
  );
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [overdueOnly, setOverdueOnly] = useState(initialOverdue);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<TaskItem | null>(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<TaskItem | null>(null);

  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const canCreate = currentUserRole === "OWNER" || currentUserRole === "MANAGER";
  const canManage = currentUserRole === "OWNER" || currentUserRole === "MANAGER";

  const canChangeStatus = (task: TaskItem) => {
    if (canManage) return true;
    if (currentUserRole === "VOLUNTEER" && task.assigneeId === currentUserId) {
      return true;
    }
    return false;
  };

  async function handleQuickStatusChange(task: TaskItem, newStatus: TaskStatus) {
    if (task.status === newStatus || !canChangeStatus(task)) return;

    setUpdatingTaskId(task.id);
    try {
      const res = await quickUpdateTaskStatusAction({
        taskId: task.id,
        eventId,
        status: newStatus,
      });

      if (res.success) {
        startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      setUpdatingTaskId(null);
    }
  }

  // Filter tasks
  const now = new Date();
  const filteredTasks = tasks.filter((task) => {
    // Search by title
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTitle = task.title.toLowerCase().includes(q);
      const matchDesc = task.description?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc) return false;
    }

    // Status filter
    if (statusFilter !== "ALL" && task.status !== statusFilter) {
      return false;
    }

    // Priority filter
    if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
      return false;
    }

    // Assignee filter
    if (assigneeFilter === "UNASSIGNED" && task.assigneeId !== null) {
      return false;
    }
    if (
      assigneeFilter !== "ALL" &&
      assigneeFilter !== "UNASSIGNED" &&
      task.assigneeId !== assigneeFilter
    ) {
      return false;
    }

    // Overdue filter
    if (overdueOnly && !isTaskOverdue(task, now)) {
      return false;
    }

    return true;
  });

  const getPriorityBadge = (priority: TaskPriority) => {
    switch (priority) {
      case "HIGH":
        return (
          <Badge
            variant="outline"
            className="border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10 text-[11px]"
          >
            High
          </Badge>
        );
      case "MEDIUM":
        return (
          <Badge
            variant="outline"
            className="border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 text-[11px]"
          >
            Medium
          </Badge>
        );
      case "LOW":
        return (
          <Badge
            variant="outline"
            className="border-slate-500/30 text-slate-600 dark:text-slate-400 bg-slate-500/10 text-[11px]"
          >
            Low
          </Badge>
        );
    }
  };

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case "COMPLETED":
        return (
          <Badge
            variant="outline"
            className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 text-[11px]"
          >
            Completed
          </Badge>
        );
      case "IN_PROGRESS":
        return (
          <Badge
            variant="outline"
            className="border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10 text-[11px]"
          >
            In Progress
          </Badge>
        );
      case "TODO":
        return (
          <Badge
            variant="outline"
            className="border-slate-400/30 text-muted-foreground bg-muted/40 text-[11px]"
          >
            To Do
          </Badge>
        );
    }
  };

  const hasActiveFilters =
    Boolean(searchTerm) ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    assigneeFilter !== "ALL" ||
    overdueOnly;

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
    setAssigneeFilter("ALL");
    setOverdueOnly(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ListTodo className="h-5 w-5 text-primary" />
            <span>Tasks</span>
            <Badge variant="secondary" className="ml-1 text-xs">
              {tasks.length}
            </Badge>
          </h2>
          <p className="text-xs text-muted-foreground">
            Manage preparation checklists, deadlines, and team assignments
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => {
              setTaskToEdit(null);
              setIsDialogOpen(true);
            }}
            className="shrink-0"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Task
          </Button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardContent className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {/* Search Input */}
            <div className="relative lg:col-span-2">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>

            {/* Status Filter */}
            <div>
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="ALL">All Statuses</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            {/* Priority Filter */}
            <div>
              <select
                aria-label="Filter by Priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="ALL">All Priorities</option>
                <option value="HIGH">High Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="LOW">Low Priority</option>
              </select>
            </div>

            {/* Assignee Filter */}
            <div>
              <select
                aria-label="Filter by Assignee"
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="ALL">All Assignees</option>
                <option value="UNASSIGNED">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name || m.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Overdue Toggle & Active Filters Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50 text-xs">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="rounded border-input text-rose-600 focus:ring-rose-500 h-4 w-4"
              />
              <span className={`font-medium ${overdueOnly ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}>
                Show Overdue Tasks Only
              </span>
            </label>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-7 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3 mr-1" />
                Clear Filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Task List or Empty States */}
      {tasks.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <ListTodo className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No tasks yet</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Break down this event into clear tasks, assign deadlines, and track completion progress.
            </p>
            {canCreate && (
              <Button
                onClick={() => {
                  setTaskToEdit(null);
                  setIsDialogOpen(true);
                }}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Create First Task
              </Button>
            )}
          </div>
        </Card>
      ) : filteredTasks.length === 0 ? (
        <Card className="p-8 text-center border-dashed">
          <div className="flex flex-col items-center justify-center space-y-2">
            <Filter className="h-8 w-8 text-muted-foreground/60" />
            <h3 className="text-base font-medium text-foreground">No matching tasks</h3>
            <p className="text-xs text-muted-foreground">
              Try adjusting or clearing your search filters to find what you are looking for.
            </p>
            <Button variant="outline" size="sm" onClick={clearFilters} className="mt-2">
              Reset Filters
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isOverdue = isTaskOverdue(task, now);
            const isCompleted = task.status === "COMPLETED";
            const isUpdating = updatingTaskId === task.id;
            const canStatus = canChangeStatus(task);

            const formattedDeadline = task.deadline
              ? new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "numeric",
                }).format(new Date(task.deadline))
              : null;

            return (
              <div
                key={task.id}
                className={`p-4 rounded-xl border transition-all ${
                  isCompleted
                    ? "bg-card/40 border-border/60 opacity-80"
                    : isOverdue
                    ? "bg-rose-500/5 border-rose-500/30"
                    : "bg-card border-border hover:border-primary/40 shadow-xs"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {/* Left: Quick Status & Title */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {/* Quick Status Control */}
                    <div className="pt-0.5 shrink-0">
                      {isUpdating ? (
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      ) : (
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          disabled={!canStatus}
                          onChange={(e) =>
                            handleQuickStatusChange(task, e.target.value as TaskStatus)
                          }
                          className={`h-7 text-xs font-medium rounded-md border px-2 py-0.5 bg-background shadow-xs focus:ring-1 focus:ring-primary ${
                            !canStatus ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                          } ${
                            isCompleted
                              ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                              : task.status === "IN_PROGRESS"
                              ? "border-blue-500/40 text-blue-600 dark:text-blue-400"
                              : "border-border text-foreground"
                          }`}
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      )}
                    </div>

                    {/* Task Title & Details */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold text-foreground ${
                            isCompleted ? "line-through text-muted-foreground" : ""
                          }`}
                        >
                          {task.title}
                        </span>

                        {/* Overdue Badge */}
                        {isOverdue && (
                          <Badge
                            variant="destructive"
                            className="bg-rose-500 text-white font-bold text-[10px] px-1.5 py-0 h-4"
                          >
                            Overdue
                          </Badge>
                        )}

                        {/* Priority Badge */}
                        {getPriorityBadge(task.priority)}

                        {/* Status Badge */}
                        {getStatusBadge(task.status)}
                      </div>

                      {task.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {task.description}
                        </p>
                      )}

                      {/* Meta: Deadline & Assignee */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                        {formattedDeadline && (
                          <div
                            className={`flex items-center gap-1 ${
                              isOverdue ? "text-rose-600 dark:text-rose-400 font-medium" : ""
                            }`}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>{formattedDeadline}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5" />
                          <span>
                            {task.assignee
                              ? task.assignee.name || task.assignee.email
                              : "Unassigned"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions (Edit & Delete for Owner/Manager) */}
                  {canManage && (
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center border-t sm:border-t-0 pt-2 sm:pt-0 border-border/50">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTaskToEdit(task);
                          setIsDialogOpen(true);
                        }}
                        className="h-8 px-2 text-muted-foreground hover:text-foreground"
                      >
                        <Edit2 className="h-3.5 w-3.5 mr-1" />
                        <span className="text-xs">Edit</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTaskToDelete(task);
                          setIsDeleteDialogOpen(true);
                        }}
                        className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                        <span className="text-xs">Delete</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Create / Edit Dialog */}
      <TaskDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        eventId={eventId}
        taskToEdit={taskToEdit}
        members={members}
      />

      {/* Task Delete Confirmation Dialog */}
      <TaskDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        task={taskToDelete}
      />
    </div>
  );
}

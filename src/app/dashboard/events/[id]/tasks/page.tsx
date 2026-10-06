import { notFound } from "next/navigation";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { TaskListView } from "@/components/tasks/task-list-view";
import type { EventMemberOption } from "@/components/tasks/task-dialog";

interface TasksPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventTasksPage({ params }: TasksPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event, role } = eventData;

  // Fetch all tasks for this event
  const tasks = await prisma.task.findMany({
    where: { eventId: event.id },
    include: {
      assignee: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: [
      { status: "asc" },
      { deadline: "asc" },
      { createdAt: "desc" },
    ],
  });

  // Prepare members for assignee dropdown
  const memberOptions: EventMemberOption[] = event.members.map((m) => ({
    userId: m.userId,
    role: m.role,
    name: m.user.name,
    email: m.user.email,
  }));

  return (
    <TaskListView
      eventId={event.id}
      tasks={tasks}
      members={memberOptions}
      currentUserId={sessionUser.id}
      currentUserRole={role}
    />
  );
}

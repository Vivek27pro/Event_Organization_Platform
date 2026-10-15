"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Sliders,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteNotificationAction,
  getNotificationsListAction,
  GetNotificationsResult,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  markNotificationUnreadAction,
  NotificationItemDTO,
} from "@/features/notifications/actions";

interface NotificationsListClientProps {
  initialData: GetNotificationsResult;
}

export function NotificationsListClient({ initialData }: NotificationsListClientProps) {
  const router = useRouter();
  const [data, setData] = useState<GetNotificationsResult>(initialData);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(false);

  async function loadData(page: number, currentFilter: "all" | "unread", eventId: string) {
    setLoading(true);
    try {
      const res = await getNotificationsListAction({
        page,
        filter: currentFilter,
        eventId: eventId === "all" ? undefined : eventId,
      });
      setData(res);
    } catch {
      // Catch silently
    } finally {
      setLoading(false);
    }
  }

  function handleFilterChange(newFilter: "all" | "unread") {
    setFilter(newFilter);
    loadData(1, newFilter, selectedEventId);
  }

  function handleEventChange(newEventId: string) {
    setSelectedEventId(newEventId);
    loadData(1, filter, newEventId);
  }

  function handlePageChange(newPage: number) {
    if (newPage >= 1 && newPage <= data.totalPages) {
      loadData(newPage, filter, selectedEventId);
    }
  }

  async function handleItemClick(item: NotificationItemDTO) {
    if (!item.readAt) {
      // Optimistic update
      setData((prev) => ({
        ...prev,
        unreadCount: Math.max(0, prev.unreadCount - 1),
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, readAt: new Date().toISOString() } : it
        ),
      }));
      try {
        await markNotificationReadAction(item.id);
      } catch {}
    }

    if (item.linkPath) {
      router.push(item.linkPath);
    }
  }

  async function handleToggleRead(item: NotificationItemDTO, e: React.MouseEvent) {
    e.stopPropagation();
    const isUnread = !item.readAt;

    if (isUnread) {
      setData((prev) => ({
        ...prev,
        unreadCount: Math.max(0, prev.unreadCount - 1),
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, readAt: new Date().toISOString() } : it
        ),
      }));
      await markNotificationReadAction(item.id);
    } else {
      setData((prev) => ({
        ...prev,
        unreadCount: prev.unreadCount + 1,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, readAt: null } : it
        ),
      }));
      await markNotificationUnreadAction(item.id);
    }
  }

  async function handleDelete(itemId: string, e: React.MouseEvent) {
    e.stopPropagation();
    const target = data.items.find((it) => it.id === itemId);
    const wasUnread = target && !target.readAt;

    setData((prev) => ({
      ...prev,
      totalCount: Math.max(0, prev.totalCount - 1),
      unreadCount: wasUnread ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
      items: prev.items.filter((it) => it.id !== itemId),
    }));

    try {
      await deleteNotificationAction(itemId);
    } catch {}
  }

  async function handleMarkAllRead() {
    setData((prev) => ({
      ...prev,
      unreadCount: 0,
      items: prev.items.map((it) => ({
        ...it,
        readAt: it.readAt || new Date().toISOString(),
      })),
    }));

    try {
      await markAllNotificationsReadAction(selectedEventId === "all" ? undefined : selectedEventId);
    } catch {}
  }

  return (
    <div className="space-y-6">
      {/* Action and Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border p-4 rounded-xl shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* All vs Unread tabs */}
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => handleFilterChange("all")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                filter === "all"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All ({data.totalCount})
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange("unread")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                filter === "unread"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Unread ({data.unreadCount})
            </button>
          </div>

          {/* Event Filter dropdown */}
          {data.eventsList.length > 0 && (
            <select
              value={selectedEventId}
              onChange={(e) => handleEventChange(e.target.value)}
              className="text-xs bg-background border border-border rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/40 text-foreground"
              aria-label="Filter by event"
            >
              <option value="all">All Events</option>
              {data.eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2">
          {data.unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              className="h-8 text-xs gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5 text-primary" />
              <span>Mark all read</span>
            </Button>
          )}

          <Button variant="ghost" size="sm" asChild className="h-8 text-xs gap-1.5">
            <Link href="/dashboard/notifications/settings">
              <Sliders className="h-3.5 w-3.5" />
              <span>Preferences</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Notifications List */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Loading notifications...
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-16 text-center">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
              <Bell className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-base text-foreground">No notifications found</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {filter === "unread"
                ? "You've read all your notifications! Switch to 'All' to review past updates."
                : "You don't have any notifications right now. Activity and reminders will appear here."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.items.map((item) => {
              const isUnread = !item.readAt;
              const formattedDate = new Date(item.createdAt).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              });

              return (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className={`p-4 sm:p-5 transition-colors flex items-start gap-4 cursor-pointer ${
                    isUnread
                      ? "bg-primary/5 hover:bg-primary/10 border-l-4 border-l-primary"
                      : "hover:bg-muted/40 border-l-4 border-l-transparent"
                  }`}
                >
                  <div className="pt-1 shrink-0">
                    {isUnread ? (
                      <div
                        className="h-2.5 w-2.5 rounded-full bg-primary shadow-xs"
                        title="Unread notification"
                      />
                    ) : (
                      <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {item.title}
                        </span>
                        {item.eventName && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-medium shrink-0">
                            {item.eventName}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formattedDate}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.body}
                    </p>

                    {item.linkPath ? (
                      <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                        <span>Go to page</span>
                        <ExternalLink className="h-3 w-3" />
                      </div>
                    ) : item.eventId && !item.hasAccess ? (
                      <p className="mt-2 text-[11px] text-muted-foreground italic">
                        Access to this event is no longer available.
                      </p>
                    ) : null}
                  </div>

                  {/* Actions: Mark read/unread & Delete */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleToggleRead(item, e)}
                      title={isUnread ? "Mark as read" : "Mark as unread"}
                      aria-label={isUnread ? "Mark as read" : "Mark as unread"}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      {isUnread ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDelete(item.id, e)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Footer */}
        {data.totalPages > 1 && (
          <div className="p-4 border-t border-border flex items-center justify-between bg-card/50">
            <p className="text-xs text-muted-foreground">
              Page {data.currentPage} of {data.totalPages} ({data.totalCount} total)
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(data.currentPage - 1)}
                disabled={data.currentPage <= 1 || loading}
                className="h-8 px-2.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(data.currentPage + 1)}
                disabled={data.currentPage >= data.totalPages || loading}
                className="h-8 px-2.5 text-xs"
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

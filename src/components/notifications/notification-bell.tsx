"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ExternalLink, X } from "lucide-react";
import {
  getUnreadNotificationCountAction,
  getRecentNotificationsDropdownAction,
  markNotificationReadAction,
  markAllNotificationsReadAction,
  NotificationItemDTO,
} from "@/features/notifications/actions";

function formatRelativeTime(dateStr: string): string {
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffDay > 0) return `${diffDay}d ago`;
    if (diffHour > 0) return `${diffHour}h ago`;
    if (diffMin > 0) return `${diffMin}m ago`;
    return "just now";
  } catch {
    return "";
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [items, setItems] = useState<NotificationItemDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Poll unread count every 30 seconds while page is visible
  useEffect(() => {
    let mounted = true;

    async function pollCount() {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await getUnreadNotificationCountAction();
        if (mounted) {
          setUnreadCount(res.count);
        }
      } catch {
        // Silently catch network or logout errors
      }
    }

    pollCount();
    const interval = setInterval(pollCount, 30_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        pollCount();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  async function handleToggle() {
    if (!isOpen) {
      setLoading(true);
      setIsOpen(true);
      try {
        const res = await getRecentNotificationsDropdownAction();
        setItems(res.items);
        setUnreadCount(res.unreadCount);
      } catch {
        // Silently catch
      } finally {
        setLoading(false);
      }
    } else {
      setIsOpen(false);
    }
  }

  async function handleMarkAllAsRead() {
    try {
      await markAllNotificationsReadAction();
      setUnreadCount(0);
      setItems((prev) =>
        prev.map((it) => ({
          ...it,
          readAt: it.readAt || new Date().toISOString(),
        }))
      );
    } catch {
      // Catch silently
    }
  }

  async function handleItemClick(item: NotificationItemDTO) {
    if (!item.readAt) {
      // Optimistic read
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, readAt: new Date().toISOString() } : it))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markNotificationReadAction(item.id);
      } catch {}
    }

    if (item.linkPath) {
      setIsOpen(false);
      router.push(item.linkPath);
    }
  }

  const badgeDisplay = unreadCount > 9 ? "9+" : unreadCount > 0 ? String(unreadCount) : null;

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
      >
        <Bell className="h-5 w-5" />
        {badgeDisplay && (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[1rem] px-1 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm animate-in fade-in zoom-in-75 duration-150"
            aria-live="polite"
          >
            {badgeDisplay}
            <span className="sr-only">{unreadCount} unread notifications</span>
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-border bg-popover shadow-xl z-50 overflow-hidden text-popover-foreground animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/60">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">Notifications</span>
              {unreadCount > 0 && (
                <span className="text-xs bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-full">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 px-2 py-1 rounded hover:bg-muted"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-muted-foreground hover:text-foreground rounded"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* List items */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-border/60">
            {loading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <Bell className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm font-medium text-foreground">All caught up!</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  No notifications to display right now.
                </p>
              </div>
            ) : (
              items.map((it) => {
                const isUnread = !it.readAt;
                return (
                  <div
                    key={it.id}
                    onClick={() => handleItemClick(it)}
                    className={`p-3.5 transition-colors cursor-pointer text-left flex gap-3 ${
                      isUnread
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="pt-0.5 shrink-0">
                      {isUnread ? (
                        <div className="h-2 w-2 rounded-full bg-primary mt-1.5" />
                      ) : (
                        <div className="h-2 w-2 rounded-full bg-transparent mt-1.5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {it.title}
                        </p>
                        <span className="text-[11px] text-muted-foreground shrink-0">
                          {formatRelativeTime(it.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {it.body}
                      </p>
                      {it.linkPath ? (
                        <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-primary">
                          <span>View details</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </div>
                      ) : it.eventId && !it.hasAccess ? (
                        <span className="mt-1 inline-block text-[10px] text-muted-foreground italic">
                          Event access no longer active
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-2 border-t border-border bg-card/40 text-center">
            <Link
              href="/dashboard/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-primary hover:underline block py-1.5"
            >
              See all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  generateMonthGrid,
  groupCalendarItemsByDate,
  type CalendarItem,
} from "@/features/calendar/calendar-utils";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  List as ListIcon,
  Grid as GridIcon,
  Clock,
  MapPin,
  Mic,
  AlertCircle,
  Filter,
} from "lucide-react";

interface CalendarViewProps {
  items: CalendarItem[];
  events: Array<{ id: string; name: string }>;
}

export function CalendarView({ items, events }: CalendarViewProps) {
  const today = new Date();
  const [viewMode, setViewMode] = useState<"month" | "list">("month");
  const [currentYear, setCurrentYear] = useState(today.getUTCFullYear());
  const [currentMonthIndex, setCurrentMonthIndex] = useState(today.getUTCMonth());

  // Filters
  const [selectedEventId, setSelectedEventId] = useState<string>("ALL");
  const [showEvents, setShowEvents] = useState(true);
  const [showTasks, setShowTasks] = useState(true);
  const [showSchedule, setShowSchedule] = useState(true);
  const [showVendorPayments, setShowVendorPayments] = useState(true);

  // Responsive default: On small screens, default to List view via async frame
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      if (window.innerWidth < 768) {
        setViewMode("list");
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, []);

  // Filter items
  const filteredItems = items.filter((item) => {
    if (selectedEventId !== "ALL" && item.eventId !== selectedEventId) {
      return false;
    }
    if (item.type === "EVENT" && !showEvents) return false;
    if (item.type === "TASK" && !showTasks) return false;
    if (item.type === "SCHEDULE" && !showSchedule) return false;
    if (item.type === "VENDOR_PAYMENT" && !showVendorPayments) return false;
    return true;
  });

  const monthGrid = generateMonthGrid(currentYear, currentMonthIndex, today);
  const itemsByDate = groupCalendarItemsByDate(filteredItems);

  // Navigation handlers
  const goToPreviousMonth = () => {
    if (currentMonthIndex === 0) {
      setCurrentMonthIndex(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonthIndex((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (currentMonthIndex === 11) {
      setCurrentMonthIndex(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonthIndex((m) => m + 1);
    }
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentYear(now.getUTCFullYear());
    setCurrentMonthIndex(now.getUTCMonth());
  };

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(currentYear, currentMonthIndex, 1)));

  const formatItemTime = (dateStr: Date | string) => {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(dateStr));
  };

  const formatItemFullDate = (dateStr: Date | string) => {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(dateStr));
  };

  const getItemBadgeStyle = (item: CalendarItem) => {
    if (item.type === "EVENT") {
      return "border-purple-500/30 text-purple-700 dark:text-purple-300 bg-purple-500/10";
    }
    if (item.type === "TASK") {
      if (item.isOverdue) {
        return "border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/15 font-semibold";
      }
      return "border-blue-500/30 text-blue-700 dark:text-blue-300 bg-blue-500/10";
    }
    if (item.type === "SCHEDULE") {
      return "border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10";
    }
    // VENDOR_PAYMENT
    if (item.isOverdue) {
      return "border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/15 font-semibold";
    }
    return "border-amber-500/30 text-amber-700 dark:text-amber-300 bg-amber-500/10";
  };

  const getItemTypeLabel = (item: CalendarItem) => {
    if (item.type === "EVENT") return "Event Date";
    if (item.type === "TASK") return item.isOverdue ? "Overdue Task" : "Task Due";
    if (item.type === "SCHEDULE") return "Schedule";
    return item.isOverdue ? "Overdue Vendor Payment" : "Vendor Payment";
  };

  return (
    <div className="space-y-6">
      {/* Top Header & View Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <CalendarIcon className="h-7 w-7 text-primary" />
            <span>Master Calendar</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Cross-event schedule, event dates, and team task deadlines
          </p>
        </div>

        {/* View Toggle & Month Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border border-border p-1 bg-card">
            <Button
              variant={viewMode === "month" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("month")}
              className="h-7 text-xs gap-1.5 px-2.5"
            >
              <GridIcon className="h-3.5 w-3.5" />
              <span>Month</span>
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="h-7 text-xs gap-1.5 px-2.5"
            >
              <ListIcon className="h-3.5 w-3.5" />
              <span>List</span>
            </Button>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center gap-1 bg-card border border-border rounded-lg p-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={goToPreviousMonth}
              title="Previous Month"
              className="h-7 w-7"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={goToToday}
              className="h-7 text-xs px-2"
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={goToNextMonth}
              title="Next Month"
              className="h-7 w-7"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Event Filter Dropdown */}
            <div className="flex items-center gap-2 max-w-xs w-full">
              <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
              <select
                aria-label="Filter by Event"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus:ring-1 focus:ring-primary"
              >
                <option value="ALL">All My Events ({events.length})</option>
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Checkboxes */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEvents}
                  onChange={(e) => setShowEvents(e.target.checked)}
                  className="rounded text-purple-600 focus:ring-purple-500 h-3.5 w-3.5"
                />
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-purple-500 inline-block" />
                  Events
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTasks}
                  onChange={(e) => setShowTasks(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                />
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-blue-500 inline-block" />
                  Task Deadlines
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSchedule}
                  onChange={(e) => setShowSchedule(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
                />
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" />
                  Schedule Items
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showVendorPayments}
                  onChange={(e) => setShowVendorPayments(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500 h-3.5 w-3.5"
                />
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500 inline-block" />
                  Vendor Payments
                </span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Calendar Views */}
      {viewMode === "month" ? (
        /* Month Grid View */
        <div className="space-y-2">
          {/* Month & Year Title */}
          <div className="flex items-center justify-between pb-1">
            <h2 className="text-xl font-bold text-foreground">{monthLabel}</h2>
            <span className="text-xs text-muted-foreground">
              {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"} scheduled
            </span>
          </div>

          <div className="border border-border rounded-xl overflow-hidden bg-card shadow-xs">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-semibold text-muted-foreground py-2">
              <div>Sun</div>
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-border/60">
              {monthGrid.map((day) => {
                const dayItems = itemsByDate.get(day.dateKey) || [];

                return (
                  <div
                    key={day.dateKey}
                    className={`min-h-[90px] sm:min-h-[115px] p-1.5 sm:p-2 flex flex-col transition-colors ${
                      !day.isCurrentMonth
                        ? "bg-muted/15 text-muted-foreground/60"
                        : "bg-card text-foreground"
                    } ${day.isToday ? "bg-primary/5" : ""}`}
                  >
                    {/* Day Number */}
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-semibold h-5 w-5 flex items-center justify-center rounded-full ${
                          day.isToday
                            ? "bg-primary text-primary-foreground font-bold shadow-xs"
                            : ""
                        }`}
                      >
                        {day.dayNumber}
                      </span>

                      {dayItems.length > 2 && (
                        <span className="text-[10px] text-muted-foreground font-medium">
                          {dayItems.length}
                        </span>
                      )}
                    </div>

                    {/* Day Items List */}
                    <div className="space-y-1 flex-1 overflow-y-auto max-h-[85px] scrollbar-none">
                      {dayItems.map((item) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className={`block p-1 rounded-md text-[11px] leading-tight border transition-all truncate hover:shadow-xs hover:scale-[1.01] ${getItemBadgeStyle(
                            item
                          )}`}
                          title={`${item.title} (${item.eventName})`}
                        >
                          <div className="flex items-center gap-1 truncate">
                            {item.isOverdue && (
                              <AlertCircle className="h-3 w-3 text-rose-500 shrink-0" />
                            )}
                            <span className="font-semibold truncate">
                              {item.title}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h2 className="text-xl font-bold text-foreground">Chronological Agenda</h2>
            <span className="text-xs text-muted-foreground">
              {filteredItems.length} items total
            </span>
          </div>

          {filteredItems.length === 0 ? (
            <Card className="border-dashed p-10 text-center">
              <div className="flex flex-col items-center justify-center space-y-2">
                <CalendarIcon className="h-8 w-8 text-muted-foreground" />
                <h3 className="text-base font-semibold text-foreground">
                  No items scheduled
                </h3>
                <p className="text-xs text-muted-foreground max-w-sm">
                  There are no events, tasks, or schedule items matching your active filter criteria.
                </p>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border bg-card shadow-xs transition-colors hover:border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    item.isOverdue ? "border-rose-500/30 bg-rose-500/5" : "border-border"
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Type Badge */}
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-semibold ${getItemBadgeStyle(item)}`}
                      >
                        {getItemTypeLabel(item)}
                      </Badge>

                      {/* Event Name Badge */}
                      <Badge variant="secondary" className="text-[11px]">
                        {item.eventName}
                      </Badge>

                      {item.status && (
                        <span className="text-xs text-muted-foreground">
                          Status: {item.status}
                        </span>
                      )}
                    </div>

                    <h4 className="text-base font-semibold text-foreground truncate">
                      {item.title}
                    </h4>

                    {/* Metadata */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {formatItemFullDate(item.date)} at {formatItemTime(item.date)}
                        </span>
                      </div>

                      {item.location && (
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{item.location}</span>
                        </div>
                      )}

                      {item.speaker && (
                        <div className="flex items-center gap-1">
                          <Mic className="h-3.5 w-3.5" />
                          <span>{item.speaker}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <Button size="sm" variant="outline" asChild className="shrink-0 self-end sm:self-center">
                    <Link href={item.href}>
                      <span>Open</span>
                      <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

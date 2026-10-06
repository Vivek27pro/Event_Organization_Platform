"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScheduleDialog, type ScheduleItemData } from "./schedule-dialog";
import { ScheduleDeleteDialog } from "./schedule-delete-dialog";
import {
  groupScheduleItemsByDay,
  checkScheduleBounds,
} from "@/features/schedule/schemas";
import { EventRole } from "@prisma/client";
import {
  Plus,
  CalendarDays,
  Clock,
  MapPin,
  Mic,
  Edit2,
  Trash2,
  AlertTriangle,
} from "lucide-react";

interface ScheduleViewProps {
  eventId: string;
  eventStartsAt?: Date | string | null;
  eventEndsAt?: Date | string | null;
  items: ScheduleItemData[];
  currentUserRole: EventRole;
}

export function ScheduleView({
  eventId,
  eventStartsAt,
  eventEndsAt,
  items,
  currentUserRole,
}: ScheduleViewProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<ScheduleItemData | null>(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<ScheduleItemData | null>(null);

  const canManage = currentUserRole === "OWNER" || currentUserRole === "MANAGER";

  const groupedDays = groupScheduleItemsByDay(items);

  const formatTime = (dateStr: Date | string) => {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(dateStr));
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <span>Event Schedule</span>
            <Badge variant="secondary" className="ml-1 text-xs">
              {items.length} {items.length === 1 ? "item" : "items"}
            </Badge>
          </h2>
          <p className="text-xs text-muted-foreground">
            Plan your event run-of-show, keynote speakers, workshops, and agenda milestones
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setItemToEdit(null);
              setIsDialogOpen(true);
            }}
            className="shrink-0"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Schedule Item
          </Button>
        )}
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <CalendarDays className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No schedule yet</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Create a timeline of sessions, presentations, meals, and activities for your event.
            </p>
            {canManage && (
              <Button
                onClick={() => {
                  setItemToEdit(null);
                  setIsDialogOpen(true);
                }}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add First Item
              </Button>
            )}
          </div>
        </Card>
      ) : (
        /* Agenda Grouped by Day */
        <div className="space-y-8">
          {groupedDays.map((dayGroup, dayIndex) => (
            <div key={dayGroup.dateKey} className="space-y-3">
              {/* Day Header */}
              <div className="flex items-center gap-2.5 pb-2 border-b border-border">
                <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                  {dayIndex + 1}
                </div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    Day {dayIndex + 1}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    ({dayGroup.dateLabel})
                  </span>
                </div>
              </div>

              {/* Items in this Day */}
              <div className="space-y-2.5 pl-2 sm:pl-4 border-l-2 border-border/60 ml-3.5">
                {dayGroup.items.map((item) => {
                  const bounds = checkScheduleBounds(
                    item.startsAt,
                    item.endsAt,
                    eventStartsAt,
                    eventEndsAt
                  );

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          {/* Time & Bounds warning */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <div className="flex items-center gap-1 font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                              <Clock className="h-3 w-3" />
                              <span>{formatTime(item.startsAt)}</span>
                              {item.endsAt && (
                                <span>– {formatTime(item.endsAt)}</span>
                              )}
                            </div>

                            {bounds.isOutside && (
                              <Badge
                                variant="outline"
                                className="border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 gap-1 text-[11px]"
                              >
                                <AlertTriangle className="h-3 w-3" />
                                <span>Outside Event Dates</span>
                              </Badge>
                            )}
                          </div>

                          {/* Title */}
                          <h4 className="text-base font-semibold text-foreground">
                            {item.title}
                          </h4>

                          {/* Description */}
                          {item.description && (
                            <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                              {item.description}
                            </p>
                          )}

                          {/* Metadata: Location & Speaker */}
                          {(item.location || item.speaker) && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                              {item.location && (
                                <div className="flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-muted-foreground/80" />
                                  <span>{item.location}</span>
                                </div>
                              )}

                              {item.speaker && (
                                <div className="flex items-center gap-1">
                                  <Mic className="h-3.5 w-3.5 text-muted-foreground/80" />
                                  <span>{item.speaker}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Actions for Owner/Manager */}
                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setItemToEdit(item);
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
                                setItemToDelete(item);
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
            </div>
          ))}
        </div>
      )}

      {/* Schedule Item Dialog (Create/Edit) */}
      <ScheduleDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        eventId={eventId}
        eventStartsAt={eventStartsAt}
        eventEndsAt={eventEndsAt}
        itemToEdit={itemToEdit}
      />

      {/* Delete Confirmation Dialog */}
      <ScheduleDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        item={itemToDelete}
      />
    </div>
  );
}

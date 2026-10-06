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
import {
  createScheduleItemAction,
  updateScheduleItemAction,
} from "@/features/schedule/actions";
import { checkScheduleBounds } from "@/features/schedule/schemas";
import { AlertTriangle, Loader2 } from "lucide-react";

export interface ScheduleItemData {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  startsAt: Date | string;
  endsAt: Date | string | null;
  location: string | null;
  speaker: string | null;
  sortOrder: number;
}

interface ScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  eventStartsAt?: Date | string | null;
  eventEndsAt?: Date | string | null;
  itemToEdit?: ScheduleItemData | null;
}

export function ScheduleDialog({
  open,
  onOpenChange,
  eventId,
  eventStartsAt,
  eventEndsAt,
  itemToEdit,
}: ScheduleDialogProps) {
  const router = useRouter();

  const [title, setTitle] = useState(itemToEdit?.title || "");
  const [description, setDescription] = useState(itemToEdit?.description || "");
  const [startsAt, setStartsAt] = useState(
    itemToEdit?.startsAt
      ? new Date(itemToEdit.startsAt).toISOString().slice(0, 16)
      : ""
  );
  const [endsAt, setEndsAt] = useState(
    itemToEdit?.endsAt
      ? new Date(itemToEdit.endsAt).toISOString().slice(0, 16)
      : ""
  );
  const [location, setLocation] = useState(itemToEdit?.location || "");
  const [speaker, setSpeaker] = useState(itemToEdit?.speaker || "");
  const [sortOrder, setSortOrder] = useState<number>(itemToEdit?.sortOrder ?? 0);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = Boolean(itemToEdit);

  // Check bounds warning in real-time
  const boundsCheck = startsAt
    ? checkScheduleBounds(startsAt, endsAt || null, eventStartsAt, eventEndsAt)
    : { isOutside: false };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    if (!startsAt) {
      setError("Start time is required");
      return;
    }

    if (endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      setError("End time must be after start time");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (isEditing && itemToEdit) {
        const res = await updateScheduleItemAction({
          itemId: itemToEdit.id,
          eventId,
          title: title.trim(),
          description: description.trim() || null,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          location: location.trim() || null,
          speaker: speaker.trim() || null,
          sortOrder,
        });

        if (!res.success) {
          setError(res.error || "Failed to update schedule item");
          setIsLoading(false);
          return;
        }
      } else {
        const res = await createScheduleItemAction({
          eventId,
          title: title.trim(),
          description: description.trim() || null,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          location: location.trim() || null,
          speaker: speaker.trim() || null,
          sortOrder,
        });

        if (!res.success) {
          setError(res.error || "Failed to create schedule item");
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
            <DialogTitle>
              {isEditing ? "Edit Schedule Item" : "Add Schedule Item"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update agenda item details, speaker, time slot, and location."
                : "Add a presentation, workshop, meal, or agenda session to the event schedule."}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="p-3 my-2 text-sm text-destructive bg-destructive/10 rounded-lg">
              {error}
            </div>
          )}

          {/* Bounds Warning Banner (allows saving) */}
          {boundsCheck.isOutside && (
            <div className="p-3 my-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
              <span>{boundsCheck.warning} (You may still save this item)</span>
            </div>
          )}

          <div className="space-y-4 py-4">
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="sched-title">Session / Activity Title *</Label>
              <Input
                id="sched-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Keynote: The Future of Events"
                required
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="sched-description">Description</Label>
              <Textarea
                id="sched-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of this session..."
                rows={2}
              />
            </div>

            {/* Start and End Times */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="sched-startsAt">Start Time *</Label>
                <Input
                  id="sched-startsAt"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sched-endsAt">End Time (Optional)</Label>
                <Input
                  id="sched-endsAt"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </div>
            </div>

            {/* Location and Speaker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="sched-location">Location / Room</Label>
                <Input
                  id="sched-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Main Auditorium, Hall B"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sched-speaker">Speaker / Host</Label>
                <Input
                  id="sched-speaker"
                  value={speaker}
                  onChange={(e) => setSpeaker(e.target.value)}
                  placeholder="e.g., Dr. Jane Doe"
                />
              </div>
            </div>

            {/* Sort Order */}
            <div className="space-y-1.5">
              <Label htmlFor="sched-sortOrder">Order Priority (within same time)</Label>
              <Input
                id="sched-sortOrder"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(parseInt(e.target.value, 10) || 0)}
                placeholder="0"
              />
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
                "Add to Schedule"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

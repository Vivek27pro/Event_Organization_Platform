import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  MapPin,
  Video,
  ArrowLeft,
  Shield,
  Tag,
  ExternalLink,
} from "lucide-react";
import { EventStatus, EventMode, EventRole } from "@prisma/client";

interface WorkspaceHeaderProps {
  event: {
    id: string;
    name: string;
    status: EventStatus;
    mode: EventMode;
    category?: { name: string } | null;
    startsAt?: Date | null;
    endsAt?: Date | null;
    venueName?: string | null;
    address?: string | null;
    meetingUrl?: string | null;
    publicSlug?: string | null;
  };
  userRole?: EventRole | null;
}

export function WorkspaceHeader({ event, userRole }: WorkspaceHeaderProps) {
  const getStatusBadgeVariant = (status: EventStatus) => {
    switch (status) {
      case "PUBLISHED":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
      case "DRAFT":
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
      case "COMPLETED":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
      case "CANCELLED":
        return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
      default:
        return "";
    }
  };

  const formattedDate = event.startsAt
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
      }).format(new Date(event.startsAt))
    : "Date not scheduled";

  return (
    <div className="space-y-4 pb-4">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/events"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          <span>All Events</span>
        </Link>

        {userRole && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full border border-border">
            <Shield className="h-3 w-3 text-primary" />
            <span>Role: <strong className="font-semibold text-foreground">{userRole}</strong></span>
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {event.name}
            </h1>
            <Badge
              variant="outline"
              className={getStatusBadgeVariant(event.status)}
            >
              {event.status}
            </Badge>
            {event.category && (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Tag className="h-3 w-3" />
                {event.category.name}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-muted-foreground/70" />
              <span>{formattedDate}</span>
            </div>

            {event.mode === "ONLINE" ? (
              <div className="flex items-center gap-1.5">
                <Video className="h-4 w-4 text-muted-foreground/70" />
                <span>Online Event</span>
              </div>
            ) : event.venueName ? (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-muted-foreground/70" />
                <span>{event.venueName}</span>
              </div>
            ) : null}
          </div>
        </div>

        {event.status === "PUBLISHED" && event.publicSlug && (
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5 shadow-xs">
              <Link href={`/e/${event.publicSlug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 text-primary" />
                <span>View public page</span>
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

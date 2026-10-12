import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventActionButtons } from "@/components/events/event-action-buttons";
import { RsvpSettingsCard } from "@/components/events/rsvp-settings-card";
import { PublicPageSettingsCard } from "@/components/events/public-page-settings-card";
import { EventCustomizationCard } from "@/components/events/event-customization-card";
import {
  Settings,
  Edit3,
  Users,
  Shield,
  AlertTriangle,
} from "lucide-react";

interface EventSettingsPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventSettingsPage({ params }: EventSettingsPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event: basicEvent, role } = eventData;

  const event = await prisma.event.findUnique({
    where: { id: basicEvent.id },
    include: {
      category: true,
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const isOwner = role === "OWNER";

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Event Details Configuration Card */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="h-5 w-5 text-primary" />
                <span>General Settings</span>
              </CardTitle>
              <CardDescription>
                Configure event details, audience visibility, and lifecycle status
              </CardDescription>
            </div>

            {isOwner && (
              <Button asChild>
                <Link href={`/dashboard/events/${event.id}/edit`}>
                  <Edit3 className="h-4 w-4 mr-2" />
                  Edit with Wizard
                </Link>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">Event Name</span>
              <p className="font-semibold text-foreground">{event.name}</p>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">Category</span>
              <div>
                <Badge variant="outline">{event.category.name}</Badge>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">Status</span>
              <div>
                <Badge
                  variant={
                    event.status === "PUBLISHED"
                      ? "default"
                      : event.status === "DRAFT"
                      ? "secondary"
                      : "destructive"
                  }
                >
                  {event.status}
                </Badge>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">Event Mode</span>
              <p className="font-semibold text-foreground">{event.mode}</p>
            </div>
          </div>

          {event.description && (
            <div className="pt-3 border-t border-border">
              <span className="text-xs text-muted-foreground font-medium block mb-1">
                Description
              </span>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                {event.description}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Public Event Page & Contact Info */}
      <PublicPageSettingsCard
        eventId={event.id}
        isOwnerOrManager={isOwner || role === "MANAGER"}
        publicSlug={event.publicSlug}
        initialContactEmail={event.contactEmail}
        eventStatus={event.status}
      />

      {/* Visual Customization & Branding (Phase 6C) */}
      <EventCustomizationCard
        eventId={event.id}
        isOwnerOrManager={isOwner || role === "MANAGER"}
        eventName={event.name}
        initialAccentColor={event.accentColor}
        initialThemeMode={event.themeMode}
        initialTagline={event.tagline}
        initialBannerUrl={event.bannerUrl}
      />

      {/* Public RSVP & Registration Settings */}
      <RsvpSettingsCard
        eventId={event.id}
        isOwner={isOwner}
        initialEnabled={event.rsvpEnabled}
        initialTokenHash={event.rsvpTokenHash}
        eventStatus={event.status}
      />

      {/* Team & Members */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <span>Event Team Members</span>
          </CardTitle>
          <CardDescription>
            Team members with role-based permissions to collaborate on this event
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            {event.members.map((member) => (
              <div
                key={member.id}
                className="py-3 flex items-center justify-between first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                    {member.user.name?.[0]?.toUpperCase() || member.user.email[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {member.user.name || "Nameless User"}
                    </p>
                    <p className="text-xs text-muted-foreground">{member.user.email}</p>
                  </div>
                </div>

                <Badge variant="outline" className="flex items-center gap-1">
                  <Shield className="h-3 w-3 text-primary" />
                  <span>{member.role}</span>
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Lifecycle Actions / Danger Zone */}
      {isOwner && (
        <Card className="border-destructive/30 bg-card/60 backdrop-blur-xs">
          <CardHeader>
            <CardTitle className="text-base text-destructive flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span>Event Lifecycle & Danger Zone</span>
            </CardTitle>
            <CardDescription>
              {event.status === "DRAFT"
                ? "Draft events can be deleted permanently or published when ready."
                : "Published events cannot be deleted to preserve records and attendee safety, but can be cancelled."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-destructive/5 border border-destructive/20">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {event.status === "DRAFT" ? "Delete Draft Event" : "Cancel Published Event"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {event.status === "DRAFT"
                    ? "Permanently removes this draft and all associated draft tasks."
                    : "Cancels this event and notifies team members. Preserves audit history."}
                </p>
              </div>

              <div>
                <EventActionButtons
                  eventId={event.id}
                  eventName={event.name}
                  status={event.status}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

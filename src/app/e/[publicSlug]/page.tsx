import { notFound } from "next/navigation";
import { Metadata } from "next";
import { prisma } from "@/lib/db";
import { PublicCheckout, PublicTicketTypeInfo } from "@/components/tickets/public-checkout";
import { isSaleWindowOpen } from "@/features/tickets/validation";
import { evaluateAccentContrast } from "@/features/events/customization";
import { isEventPubliclyAccessible } from "@/features/events/public-availability";
import { ReportEventDialog } from "@/components/events/report-event-dialog";
import {
  Calendar,
  MapPin,
  User,
  Mail,
  Tag,
  CalendarDays,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface PublicEventPageProps {
  params: Promise<{ publicSlug: string }>;
}

export async function generateMetadata({
  params,
}: PublicEventPageProps): Promise<Metadata> {
  const { publicSlug } = await params;
  const event = await prisma.event.findUnique({
    where: { publicSlug },
    select: {
      name: true,
      description: true,
      visibility: true,
      status: true,
      suspendedAt: true,
      bannerUrl: true,
    },
  });

  if (!event || !isEventPubliclyAccessible(event)) {
    return { title: "Event Not Found" };
  }

  const isPrivate = event?.visibility === "PRIVATE";
  const desc =
    event.description
      ?.slice(0, 160)
      .replace(/[\r\n]+/g, " ")
      .trim() || `Register for ${event.name}`;
  const banner =
    event.bannerUrl && event.bannerUrl.startsWith("https://")
      ? event.bannerUrl
      : undefined;

  return {
    title: `${event.name} | Event Platform`,
    description: desc,
    robots: isPrivate
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title: event.name,
      description: desc,
      images: banner ? [banner] : undefined,
    },
    twitter: {
      card: banner ? "summary_large_image" : "summary",
      title: event.name,
      description: desc,
      images: banner ? [banner] : undefined,
    },
  };
}

export default async function PublicEventPage({ params }: PublicEventPageProps) {
  const { publicSlug } = await params;

  // Fetch only safe, public-facing fields.
  // NEVER query or expose: meetingUrl, owner email, guests, tasks, budget, vendors, documents.
  const event = await prisma.event.findUnique({
    where: { publicSlug },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      suspendedAt: true,
      listedInExplore: true,
      mode: true,
      visibility: true,
      startsAt: true,
      endsAt: true,
      venueName: true,
      address: true,
      bannerUrl: true,
      contactEmail: true,
      accentColor: true,
      themeMode: true,
      tagline: true,
      category: { select: { name: true } },
      owner: { select: { name: true } },
      scheduleItems: {
        orderBy: [{ startsAt: "asc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          title: true,
          description: true,
          startsAt: true,
          endsAt: true,
          location: true,
          speaker: true,
        },
      },
      ticketTypes: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          pricePaise: true,
          quantityTotal: true,
          maxPerOrder: true,
          saleStartsAt: true,
          saleEndsAt: true,
          benefits: true,
          _count: {
            select: {
              tickets: { where: { status: { not: "CANCELLED" } } },
            },
          },
        },
      },
    },
  });

  // Security gate: only PUBLISHED events with PUBLIC or PRIVATE visibility allowed (and not suspended)
  if (!event || !isEventPubliclyAccessible(event)) {
    notFound();
  }

  const now = new Date();
  const eventCutoff = event.endsAt || event.startsAt;
  const isEventEnded = Boolean(eventCutoff && now.getTime() > new Date(eventCutoff).getTime());

  // Safe banner validation: only https URLs
  const safeBannerUrl =
    event.bannerUrl && event.bannerUrl.startsWith("https://")
      ? event.bannerUrl
      : null;

  // Map public ticket types
  const publicTicketTypes: PublicTicketTypeInfo[] = event.ticketTypes.map((tt) => {
    const sold = tt._count.tickets;
    const remaining = Math.max(0, tt.quantityTotal - sold);
    const windowCheck = isSaleWindowOpen({
      saleStartsAt: tt.saleStartsAt,
      saleEndsAt: tt.saleEndsAt,
      eventStartsAt: event.startsAt,
      eventEndsAt: event.endsAt,
      eventStatus: event.status,
      now,
    });

    const isAvailable = remaining > 0 && windowCheck.isOpen && !isEventEnded;
    const unavailableReason = isEventEnded
      ? "Event ended"
      : remaining === 0
      ? "Sold out"
      : !windowCheck.isOpen
      ? windowCheck.reason
      : undefined;

    const benefits = Array.isArray(tt.benefits) ? (tt.benefits as string[]) : [];

    return {
      id: tt.id,
      name: tt.name,
      description: tt.description,
      pricePaise: tt.pricePaise,
      benefits,
      remaining,
      maxPerOrder: tt.maxPerOrder,
      isAvailable,
      unavailableReason,
    };
  });

  // Group schedule items by day
  const scheduleByDay: Record<string, typeof event.scheduleItems> = {};
  for (const item of event.scheduleItems) {
    const dayKey = item.startsAt
      ? new Date(item.startsAt).toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Schedule";
    if (!scheduleByDay[dayKey]) {
      scheduleByDay[dayKey] = [];
    }
    scheduleByDay[dayKey].push(item);
  }

  const formattedStarts = event.startsAt
    ? new Date(event.startsAt).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
      })
    : "TBD";

  const formattedEnds = event.endsAt
    ? new Date(event.endsAt).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "numeric",
        timeZoneName: "short",
      })
    : null;

  const accentColor = event.accentColor || "#4F46E5";
  const contrast = evaluateAccentContrast(accentColor);
  const themeModeClass =
    event.themeMode === "DARK"
      ? "dark"
      : event.themeMode === "LIGHT"
      ? "light"
      : "";

  // Schema.org Event JSON-LD ONLY for events listed in Explore
  let jsonLdScript = null;
  if (
    event.listedInExplore &&
    event.status === "PUBLISHED" &&
    event.visibility === "PUBLIC" &&
    !event.suspendedAt
  ) {
    const jsonLdData: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: event.name,
      description: event.description
        ? event.description.slice(0, 500).replace(/[\r\n]+/g, " ").trim()
        : event.name,
      startDate: event.startsAt ? new Date(event.startsAt).toISOString() : undefined,
      endDate: event.endsAt ? new Date(event.endsAt).toISOString() : undefined,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode:
        event.mode === "ONLINE"
          ? "https://schema.org/OnlineEventAttendanceMode"
          : event.mode === "HYBRID"
          ? "https://schema.org/MixedEventAttendanceMode"
          : "https://schema.org/OfflineEventAttendanceMode",
    };

    if (safeBannerUrl) {
      jsonLdData.image = [safeBannerUrl];
    }

    if (event.venueName && event.mode !== "ONLINE") {
      jsonLdData.location = {
        "@type": "Place",
        name: event.venueName,
      };
    }

    // Escape '<' as '\u003c' to prevent script breakout
    const safeJsonString = JSON.stringify(jsonLdData).replace(/</g, "\\u003c");

    jsonLdScript = (
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonString }}
      />
    );
  }

  return (
    <div
      className={`min-h-screen bg-background text-foreground py-8 px-4 sm:px-6 ${themeModeClass}`}
      style={
        {
          "--event-accent": accentColor,
          "--event-accent-foreground": contrast.recommendedTextColor,
        } as React.CSSProperties
      }
    >
      {jsonLdScript}
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Banner image (https only, no-referrer policy) */}
        {safeBannerUrl && (
          <div className="w-full h-48 sm:h-72 rounded-2xl overflow-hidden border border-border shadow-xs bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeBannerUrl}
              alt={event.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Event Header */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {event.category && (
              <Badge variant="secondary" className="gap-1 font-normal text-xs">
                <Tag className="h-3 w-3" />
                <span>{event.category.name}</span>
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">
              {event.mode === "IN_PERSON"
                ? "In-Person Event"
                : event.mode === "ONLINE"
                ? "Online Event"
                : "Hybrid Event"}
            </Badge>
            {isEventEnded && (
              <Badge variant="destructive" className="text-xs">
                Event Ended
              </Badge>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {event.name}
          </h1>

          {event.tagline && (
            <p className="text-base sm:text-lg text-muted-foreground font-medium">
              {event.tagline}
            </p>
          )}

          {/* Quick Date, Location, and Organizer Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 text-xs sm:text-sm text-muted-foreground border-y border-border py-4">
            <div className="flex items-start gap-2.5">
              <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">Date & Time</p>
                <p>
                  {formattedStarts}
                  {formattedEnds ? ` – ${formattedEnds}` : ""}
                </p>
                <p className="text-[11px] text-muted-foreground/80">Local time</p>
              </div>
            </div>

            {(event.mode === "IN_PERSON" || event.mode === "HYBRID") && (
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">
                    {event.venueName || "Venue"}
                  </p>
                  {event.address ? <p>{event.address}</p> : <p>Address details TBD</p>}
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">Organized By</p>
                <p>{event.owner.name || "Event Organizer"}</p>
                {event.contactEmail && (
                  <p className="text-xs text-primary flex items-center gap-1 mt-0.5">
                    <Mail className="h-3 w-3" />
                    <span>{event.contactEmail}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Description Section (Plain text rendered securely, never dangerouslySetInnerHTML) */}
        {event.description && (
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">About This Event</h2>
            <div className="p-5 rounded-xl border border-border/70 bg-card/40 backdrop-blur-xs">
              <p className="whitespace-pre-line text-sm text-muted-foreground leading-relaxed">
                {event.description}
              </p>
            </div>
          </div>
        )}

        {/* Schedule / Agenda Section */}
        {Object.keys(scheduleByDay).length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              <span>Event Schedule</span>
            </h2>

            <div className="space-y-4">
              {Object.entries(scheduleByDay).map(([day, items]) => (
                <div
                  key={day}
                  className="rounded-xl border border-border bg-card/50 backdrop-blur-xs p-4 space-y-3"
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                    {day}
                  </h3>
                  <div className="divide-y divide-border/60">
                    {items.map((item) => (
                      <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <p className="text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          {item.startsAt && (
                            <span className="text-xs text-muted-foreground font-mono">
                              {new Date(item.startsAt).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                              {item.endsAt
                                ? ` - ${new Date(item.endsAt).toLocaleTimeString("en-US", {
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}`
                                : ""}
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          {item.location && <span>📍 {item.location}</span>}
                          {item.speaker && <span>🎤 {item.speaker}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tickets Section with Interactive Checkout */}
        <div id="tickets" className="pt-4 border-t border-border">
          <PublicCheckout
            eventId={event.id}
            eventName={event.name}
            isEventEnded={isEventEnded}
            ticketTypes={publicTicketTypes}
          />
        </div>

        {/* Public Contact Footer */}
        {/* Public Contact & Safety Footer */}
        <div className="pt-8 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          {event.contactEmail ? (
            <div>
              <span>Questions about this event? Contact </span>
              <a
                href={`mailto:${event.contactEmail}`}
                className="text-primary hover:underline font-semibold"
              >
                {event.contactEmail}
              </a>
            </div>
          ) : (
            <div />
          )}

          <div>
            <ReportEventDialog publicSlug={publicSlug} eventName={event.name} />
          </div>
        </div>
      </div>
    </div>
  );
}

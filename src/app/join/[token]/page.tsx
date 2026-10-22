import { Metadata } from "next";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/tokens";
import { JoinForm } from "./join-form";
import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GuestStatus } from "@prisma/client";

export const metadata: Metadata = {
  title: "Register for Event | Event Platform",
  description: "Sign up and RSVP for the event.",
};

interface JoinPageProps {
  params: Promise<{ token: string }>;
}

export default async function JoinPage({ params }: JoinPageProps) {
  const { token } = await params;

  const tokenHash = hashToken(token);

  const event = await prisma.event.findUnique({
    where: { rsvpTokenHash: tokenHash },
    select: {
      id: true,
      name: true,
      startsAt: true,
      endsAt: true,
      venueName: true,
      address: true,
      maxCapacity: true,
      status: true,
      suspendedAt: true,
      rsvpEnabled: true,
      accentColor: true,
      themeMode: true,
      guests: {
        where: {
          status: { in: [GuestStatus.CONFIRMED, GuestStatus.REGISTERED, GuestStatus.ATTENDED] },
        },
        select: {
          partySize: true,
        },
      },
    },
  });

  // Security check: Only accessible if link is enabled, event is PUBLISHED, and not suspended
  if (!event || !event.rsvpEnabled || event.status !== "PUBLISHED" || event.suspendedAt) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-xl text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Registration Unavailable</h1>
          <p className="text-sm text-muted-foreground">
            This registration link is not currently active, has expired, or registration is disabled by the organizer.
          </p>
          <div className="pt-2">
            <Button asChild variant="outline">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const currentHeadcount = event.guests.reduce((sum, g) => sum + (g.partySize || 1), 0);
  const isFull = event.maxCapacity ? currentHeadcount >= event.maxCapacity : false;

  const accentColor = event.accentColor || "#4F46E5";
  const themeModeClass =
    event.themeMode === "DARK"
      ? "dark"
      : event.themeMode === "LIGHT"
      ? "light"
      : "";

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 sm:p-6 bg-radial from-card/80 to-background ${themeModeClass}`}
      style={
        {
          "--event-accent": accentColor,
        } as React.CSSProperties
      }
    >
      <JoinForm
        token={token}
        eventName={event.name}
        startsAt={event.startsAt ? event.startsAt.toISOString() : null}
        venueName={event.venueName}
        address={event.address}
        isFull={isFull}
      />
    </div>
  );
}

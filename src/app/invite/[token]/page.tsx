import crypto from "crypto";
import { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { isValidReturnUrl } from "@/features/team/schemas";
import { InviteAcceptClient } from "@/components/events/invite-accept-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  ShieldAlert,
  AlertTriangle,
  LogIn,
  UserPlus,
  ShieldCheck,
  Shield,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Team Invitation",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

// In-memory rate limiting map per client IP (60 requests / minute)
const ipRateLimitMap = new Map<string, { count: number; resetAt: number }>();

function isIpRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = ipRateLimitMap.get(ip);
  if (!record || now > record.resetAt) {
    ipRateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (record.count >= 60) {
    return true;
  }
  record.count += 1;
  return false;
}

async function getValidInvite(rawToken: string) {
  const cleanToken = rawToken ? rawToken.trim() : "";
  if (!cleanToken || cleanToken.length < 20) return null;

  const tokenHash = crypto.createHash("sha256").update(cleanToken).digest("hex");
  const invite = await prisma.eventInvite.findUnique({
    where: { tokenHash },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          startsAt: true,
          mode: true,
          venueName: true,
        },
      },
      invitedBy: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  if (!invite) return null;

  if (invite.status !== "PENDING" || new Date(invite.expiresAt).getTime() <= Date.now()) {
    return null;
  }

  return invite;
}

export default async function InviteTokenPage({ params }: InvitePageProps) {
  const { token } = await params;

  // Rate limit by IP
  let clientIp = "127.0.0.1";
  try {
    const headersList = await headers();
    clientIp =
      headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headersList.get("x-real-ip") ||
      "127.0.0.1";
  } catch {}

  const isLimited = isIpRateLimited(clientIp);
  const invite = isLimited ? null : await getValidInvite(token);

  // Generic invalid / expired / revoked security screen
  if (!invite) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-14 h-14 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto border border-destructive/20">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Invite Not Valid
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            This invitation link is invalid, expired, revoked, or has already been accepted. Please contact the event organizer for a new invitation link.
          </p>
          <div className="pt-2">
            <Button asChild variant="outline">
              <Link href="/dashboard">Return to Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const session = await auth();
  const currentReturnUrl = `/invite/${token}`;
  const isSafeReturnUrl = isValidReturnUrl(currentReturnUrl);
  const returnParam = isSafeReturnUrl ? `?callbackUrl=${encodeURIComponent(currentReturnUrl)}` : "";

  // Visitor is not logged in: prompt login/registration
  if (!session?.user?.id) {
    return (
      <div className="min-h-screen bg-muted/20 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-6 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
            <Users className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <Badge variant="outline" className="text-xs py-0.5 px-2">
              Team Invitation
            </Badge>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              Join {invite.event.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{invite.invitedBy.name || "The organizer"}</strong> has invited you to collaborate as a{" "}
              <strong className="text-primary">{invite.role}</strong>.
            </p>
          </div>

          <div className="p-4 bg-muted/40 rounded-xl text-left text-xs space-y-2 border border-border/80">
            <div className="flex items-center gap-2 text-foreground font-medium">
              <Shield className="h-4 w-4 text-primary" />
              <span>Assigned Role: {invite.role}</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              To accept this invitation and access team management tools, please log in or create an account using the invited email address.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button asChild className="w-full h-11 gap-2 font-semibold">
              <Link href={`/login${returnParam}`}>
                <LogIn className="h-4 w-4" />
                <span>Log In to Accept</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full h-11 gap-2">
              <Link href={`/register${returnParam}`}>
                <UserPlus className="h-4 w-4" />
                <span>Create New Account</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Visitor is logged in: verify DB status
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, emailVerifiedAt: true, name: true },
  });

  // Verification Gate: user email must be verified
  if (!dbUser || !dbUser.emailVerifiedAt) {
    return (
      <div className="min-h-screen bg-muted/20 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-amber-500/30 rounded-2xl p-8 text-center space-y-6 shadow-xl">
          <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center mx-auto">
            <ShieldAlert className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-foreground">Email Verification Required</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              For security, you must verify your email address (
              <strong className="text-foreground">{dbUser?.email}</strong>) before you can accept team invitations.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button asChild className="w-full">
              <Link href="/profile">Go to Profile & Verify Email</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Email Mismatch Gate: logged in email must match invited email
  // NOTE: Per task requirements, do NOT reveal the invited email address!
  if (dbUser.email.toLowerCase() !== invite.emailNormalized.toLowerCase()) {
    return (
      <div className="min-h-screen bg-muted/20 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-6 shadow-xl">
          <div className="w-14 h-14 rounded-full bg-muted text-muted-foreground border border-border flex items-center justify-center mx-auto">
            <ShieldAlert className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-foreground">Different Account Logged In</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You are currently logged in as <strong className="text-foreground">{dbUser.email}</strong>, which does not match this invitation.
            </p>
            <p className="text-xs text-muted-foreground">
              Please switch to the account associated with the email address this invitation was sent to.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button asChild variant="outline" className="w-full">
              <Link href="/logout">Log Out to Switch Account</Link>
            </Button>
            <Button asChild variant="ghost" className="w-full text-xs">
              <Link href="/dashboard">Return to Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Verified & Matching Account: Ready to accept!
  return (
    <div className="min-h-screen bg-muted/20 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 space-y-6 shadow-xl">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
            <Users className="h-7 w-7" />
          </div>
          <Badge variant="outline" className="text-xs py-0.5 px-2">
            Team Invitation
          </Badge>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Join {invite.event.name}
          </h1>
          <p className="text-xs text-muted-foreground">
            Invited by <strong className="text-foreground">{invite.invitedBy.name || "Event Organizer"}</strong>
          </p>
        </div>

        <div className="p-4 bg-muted/40 rounded-xl space-y-3 text-xs border border-border/80">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Assigned Role:</span>
            <Badge variant="default" className="text-xs">
              <ShieldCheck className="h-3 w-3 mr-1" />
              {invite.role}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Logged-in Account:</span>
            <span className="font-semibold text-foreground">{dbUser.email}</span>
          </div>
          {invite.event.startsAt && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Event Date:</span>
              <span className="text-foreground">
                {new Date(invite.event.startsAt).toLocaleDateString()}
              </span>
            </div>
          )}
          {invite.event.venueName && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Location:</span>
              <span className="text-foreground">{invite.event.venueName}</span>
            </div>
          )}
        </div>

        <InviteAcceptClient token={token} />
      </div>
    </div>
  );
}

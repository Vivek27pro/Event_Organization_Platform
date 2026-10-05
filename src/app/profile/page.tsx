import Link from "next/link";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, LogOut } from "lucide-react";
import { ProfileForms } from "./profile-forms";
import { logoutAction } from "@/features/auth/actions";

export default async function ProfilePage() {
  const sessionUser = await requireUser();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Header */}
      <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold text-foreground hover:opacity-90"
          >
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
              <Calendar className="h-4 w-4" />
            </div>
            <span>Event Platform</span>
          </Link>

          <span className="text-muted-foreground">/</span>

          <h1 className="text-sm font-semibold text-foreground">Profile & Account Settings</h1>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Link>
          </Button>
          <form action={logoutAction}>
            <Button variant="secondary" size="sm" type="submit">
              <LogOut className="h-4 w-4 mr-1.5" />
              Sign Out
            </Button>
          </form>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Account Settings</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your personal profile details and security credentials.
          </p>
        </div>

        <ProfileForms
          initialName={user?.name || ""}
          email={user?.email || ""}
          globalRole={user?.globalRole || "USER"}
          intendedUse={user?.intendedUse || "Not specified"}
        />
      </main>
    </div>
  );
}

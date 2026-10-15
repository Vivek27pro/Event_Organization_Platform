"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acceptEventInviteAction } from "@/features/team/actions";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";

interface InviteAcceptClientProps {
  token: string;
}

export function InviteAcceptClient({ token }: InviteAcceptClientProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    setError(null);

    startTransition(async () => {
      const result = await acceptEventInviteAction(token);

      if (!result.success) {
        setError(result.error || "Failed to accept invitation");
        return;
      }

      setIsSuccess(true);
      setTimeout(() => {
        router.push(`/dashboard/events/${result.eventId}`);
      }, 1200);
    });
  }

  if (isSuccess) {
    return (
      <div className="space-y-3 text-center py-2">
        <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <p className="text-base font-bold text-foreground">Welcome to the Team!</p>
          <p className="text-xs text-muted-foreground">Redirecting to the event workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-xl flex items-center gap-2 text-left">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Button
        onClick={handleAccept}
        disabled={isPending}
        className="w-full gap-2 text-sm font-semibold h-11"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Joining Team...</span>
          </>
        ) : (
          <>
            <span>Accept Invitation & Join Team</span>
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </Button>
    </div>
  );
}

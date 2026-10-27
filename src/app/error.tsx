"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw, Home } from "lucide-react";
import { logger } from "@/lib/logger";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const errorId = error.digest || "ERR-APP";

  useEffect(() => {
    logger.error(`[Application Error: ${errorId}]`, error);
  }, [error, errorId]);

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full space-y-6">
        <div className="h-14 w-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto border border-destructive/20">
          <AlertCircle className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Something went wrong
          </h1>
          <p className="text-sm text-muted-foreground">
            An unexpected error occurred while processing your request. Our engineering team has been notified.
          </p>
        </div>

        {errorId && (
          <div className="p-3 bg-muted/60 rounded-lg border border-border text-xs text-muted-foreground">
            Reference ID: <span className="font-mono font-semibold text-foreground">{errorId}</span>
          </div>
        )}

        {isDev && (
          <div className="text-left p-4 bg-destructive/5 rounded-lg border border-destructive/20 text-xs text-destructive font-mono overflow-x-auto max-h-40">
            {error.message}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button onClick={() => reset()} variant="default" className="w-full sm:w-auto min-h-[44px]">
            <RefreshCw className="h-4 w-4 mr-2" />
            Try again
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto min-h-[44px]">
            <Link href="/">
              <Home className="h-4 w-4 mr-2" />
              Return Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

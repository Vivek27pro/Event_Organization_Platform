"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/features/auth/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LogoutPage() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(true);

  useEffect(() => {
    async function performSignOut() {
      try {
        await logoutAction();
      } catch {
        // Fallback redirect
        router.push("/login");
      } finally {
        setIsSigningOut(false);
      }
    }

    performSignOut();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-background">
      <Card className="w-full max-w-sm text-center border-border shadow-md">
        <CardHeader className="flex flex-col items-center gap-2">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <LogOut className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Signing Out</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isSigningOut ? (
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Ending session and redirecting...</span>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                You have been signed out of your account.
              </p>
              <Button
                variant="default"
                className="w-full"
                onClick={() => router.push("/login")}
              >
                Return to Sign In
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

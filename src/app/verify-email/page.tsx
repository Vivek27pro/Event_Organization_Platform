"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { verifyEmailAction } from "@/features/auth/actions";
import { Calendar, CheckCircle2, AlertCircle, Loader2, MailCheck } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";

  const [token, setToken] = useState(tokenFromUrl);
  const [isVerifying, setIsVerifying] = useState(() => Boolean(tokenFromUrl));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleVerify(tokenToUse: string) {
    if (!tokenToUse) {
      setErrorMessage("Please provide a valid verification token.");
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await verifyEmailAction(tokenToUse);
      if (!res.success) {
        setErrorMessage(res.error || "Email verification failed.");
      } else {
        setSuccessMessage(res.message || "Your email address has been verified successfully!");
      }
    } catch {
      setErrorMessage("An unexpected error occurred during verification.");
    } finally {
      setIsVerifying(false);
    }
  }

  // Auto-verify if token is present in the URL on load
  useEffect(() => {
    let active = true;

    if (tokenFromUrl) {
      verifyEmailAction(tokenFromUrl)
        .then((res) => {
          if (!active) return;
          setIsVerifying(false);
          if (!res.success) {
            setErrorMessage(res.error || "Email verification failed.");
          } else {
            setSuccessMessage(res.message || "Your email address has been verified successfully!");
          }
        })
        .catch(() => {
          if (!active) return;
          setIsVerifying(false);
          setErrorMessage("An unexpected error occurred during verification.");
        });
    }

    return () => {
      active = false;
    };
  }, [tokenFromUrl]);

  return (
    <Card className="border-border shadow-lg">
      <CardHeader className="text-center space-y-1">
        <div className="mx-auto mb-2 h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
          <MailCheck className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl">Email Verification</CardTitle>
        <CardDescription>
          Confirm your email address to activate all platform features
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isVerifying && (
          <div className="flex flex-col items-center justify-center py-6 gap-3 text-muted-foreground text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span>Verifying your email token...</span>
          </div>
        )}

        {!isVerifying && errorMessage && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>{errorMessage}</div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerify(token);
              }}
              className="space-y-4 pt-2"
            >
              <div className="space-y-2 text-left">
                <Label htmlFor="token">Enter Verification Token</Label>
                <Input
                  id="token"
                  placeholder="Paste verification token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                Try Verification Again
              </Button>
            </form>
          </div>
        )}

        {!isVerifying && successMessage && (
          <div className="space-y-4 text-center">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400 text-left">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{successMessage}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your email is now verified. You can sign in and access all platform features.
                </p>
              </div>
            </div>

            <Button asChild className="w-full">
              <Link href="/login">Continue to Sign In</Link>
            </Button>
          </div>
        )}

        {!isVerifying && !errorMessage && !successMessage && !tokenFromUrl && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerify(token);
            }}
            className="space-y-4"
          >
            <div className="space-y-2 text-left">
              <Label htmlFor="token">Verification Token</Label>
              <Input
                id="token"
                placeholder="Paste the verification token from your email"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full">
              Verify Email
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="flex justify-center border-t border-border pt-4">
        <Link
          href="/login"
          className="text-sm font-medium text-primary hover:underline underline-offset-4"
        >
          Return to Sign In
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground hover:opacity-90"
          >
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
              <Calendar className="h-5 w-5" />
            </div>
            Event Platform
          </Link>
        </div>

        <Suspense fallback={<div className="text-center p-8 text-muted-foreground">Loading...</div>}>
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}

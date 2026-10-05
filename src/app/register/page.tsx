"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { registerAction } from "@/features/auth/actions";
import { Calendar, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const INTENDED_USE_OPTIONS = [
  {
    value: "ORGANIZE",
    label: "Organize events",
    desc: "Create and host conferences, meetups, parties, or workshops",
  },
  {
    value: "ATTEND",
    label: "Attend events",
    desc: "Discover events, purchase tickets, and check in seamlessly",
  },
  {
    value: "PROVIDE_SERVICES",
    label: "Provide services / Vendor",
    desc: "Offer catering, photography, AV, or other event vendor services",
  },
  {
    value: "MANAGE_FOR_ORG",
    label: "Manage for an organization",
    desc: "Coordinate team events, corporate functions, or university programs",
  },
] as const;

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [intendedUse, setIntendedUse] = useState<string>("ORGANIZE");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const res = await registerAction({
        name,
        email,
        password,
        intendedUse: intendedUse as "ORGANIZE" | "ATTEND" | "PROVIDE_SERVICES" | "MANAGE_FOR_ORG",
      });

      if (!res.success) {
        setErrorMessage(res.error || "Failed to create account.");
      } else {
        setSuccessMessage(
          res.message || "Registration successful! Verification link sent to server console."
        );
        // Clear form
        setName("");
        setEmail("");
        setPassword("");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden bg-background">
      {/* Background accents */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[140px]" />
      </div>

      <div className="w-full max-w-lg space-y-6">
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
          <p className="text-sm text-muted-foreground">
            Create an account to start organizing and attending events
          </p>
        </div>

        <Card className="border-border shadow-lg">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl">Create your account</CardTitle>
            <CardDescription>
              Enter your information below to register
            </CardDescription>
          </CardHeader>

          <CardContent>
            {errorMessage && (
              <div className="mb-4 flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>{errorMessage}</div>
              </div>
            )}

            {successMessage && (
              <div className="mb-4 flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="font-semibold">{successMessage}</p>
                  <p className="text-xs text-muted-foreground">
                    In development, the verification link is printed directly to the server terminal.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 text-foreground"
                    onClick={() => router.push("/login")}
                  >
                    Go to Login
                  </Button>
                </div>
              </div>
            )}

            {!successMessage && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Jane Doe"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                  />
                  <p className="text-xs text-muted-foreground">
                    Must be at least 8 characters long
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <Label>What do you want to use the platform for?</Label>
                  <div className="grid grid-cols-1 gap-2.5">
                    {INTENDED_USE_OPTIONS.map((option) => {
                      const isSelected = intendedUse === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`flex items-start gap-3 p-3 rounded-lg border text-sm cursor-pointer transition-all ${
                            isSelected
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border hover:bg-muted/50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="intendedUse"
                            value={option.value}
                            checked={isSelected}
                            onChange={() => setIntendedUse(option.value)}
                            className="mt-1 text-primary focus:ring-primary"
                            disabled={isLoading}
                          />
                          <div>
                            <div className="font-medium text-foreground">
                              {option.label}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {option.desc}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full mt-4"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Creating account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="flex justify-center border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-primary hover:underline underline-offset-4"
              >
                Sign in
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

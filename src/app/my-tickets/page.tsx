import { Metadata } from "next";
import Link from "next/link";
import { FindTicketsForm } from "@/components/tickets/find-tickets-form";
import { Ticket, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Find My Tickets",
  description: "Retrieve your event tickets and digital entry passes.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function FindMyTicketsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto shadow-xs">
            <Ticket className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Find My Tickets
          </h1>
          <p className="text-sm text-muted-foreground">
            Lost your confirmation link? Enter your email address to receive a private access link to your tickets.
          </p>
        </div>

        <Card className="border-border/80 bg-card/60 backdrop-blur-xs shadow-md">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold">
              Attendee Ticket Lookup
            </CardTitle>
            <CardDescription className="text-xs">
              We’ll email you a secure link valid for 30 minutes to view all your active tickets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FindTicketsForm />
          </CardContent>
        </Card>

        <div className="text-center">
          <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1.5">
            <Link href="/login">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Login</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

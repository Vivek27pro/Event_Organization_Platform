"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Check, Info, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationCategory } from "@prisma/client";
import { updateNotificationPreferenceAction } from "@/features/notifications/actions";

interface NotificationPreferencesClientProps {
  initialPreferences: Record<NotificationCategory, boolean>;
}

export function NotificationPreferencesClient({
  initialPreferences,
}: NotificationPreferencesClientProps) {
  const [preferences, setPreferences] =
    useState<Record<NotificationCategory, boolean>>(initialPreferences);
  const [savingCategory, setSavingCategory] = useState<NotificationCategory | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  async function handleToggle(category: NotificationCategory) {
    const updatedValue = !preferences[category];
    setSavingCategory(category);
    setSaveSuccess(false);

    try {
      await updateNotificationPreferenceAction(category, updatedValue);
      setPreferences((prev) => ({ ...prev, [category]: updatedValue }));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch {
      // Revert if error
    } finally {
      setSavingCategory(null);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header with back link */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Link href="/dashboard/notifications">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Notifications</span>
          </Link>
        </Button>

        {saveSuccess && (
          <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 animate-in fade-in duration-200">
            <Check className="h-3.5 w-3.5" />
            Preferences saved
          </span>
        )}
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-xl">Notification Preferences</CardTitle>
          <CardDescription>
            Choose what in-app notifications and alerts you receive about your events.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Important note */}
          <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/60 border border-border text-xs text-muted-foreground">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-foreground mb-0.5">Critical Team Notices</p>
              <p>
                Security and membership removal notices (such as being removed from an event team) are mandatory and will always be delivered to your account regardless of these preferences.
              </p>
            </div>
          </div>

          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {/* Category: ACTIVITY */}
            <div className="p-5 flex items-center justify-between gap-4 bg-card">
              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Activity & Registrations</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                    Notifications for new guest registrations, RSVP changes, ticket purchases, custom form digest, and capacity warnings.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.ACTIVITY}
                disabled={savingCategory === "ACTIVITY"}
                onClick={() => handleToggle("ACTIVITY")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  preferences.ACTIVITY ? "bg-primary" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    preferences.ACTIVITY ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Category: REMINDERS */}
            <div className="p-5 flex items-center justify-between gap-4 bg-card">
              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Reminders & Deadlines</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                    Automated reminders when an event starts tomorrow, tasks assigned to you, tasks due soon or overdue, and upcoming vendor payment deadlines.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.REMINDERS}
                disabled={savingCategory === "REMINDERS"}
                onClick={() => handleToggle("REMINDERS")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  preferences.REMINDERS ? "bg-primary" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    preferences.REMINDERS ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Category: TEAM */}
            <div className="p-5 flex items-center justify-between gap-4 bg-card">
              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Team Collaboration</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                    Notifications when invites are accepted and role updates occur. (Removal notices are always sent).
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.TEAM}
                disabled={savingCategory === "TEAM"}
                onClick={() => handleToggle("TEAM")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  preferences.TEAM ? "bg-primary" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    preferences.TEAM ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateEventContactEmailAction } from "@/features/tickets/actions";
import { Copy, Check, ExternalLink, Mail, Globe, AlertCircle, Loader2 } from "lucide-react";

interface PublicPageSettingsCardProps {
  eventId: string;
  isOwnerOrManager: boolean;
  publicSlug: string | null;
  initialContactEmail: string | null;
  eventStatus: string;
}

export function PublicPageSettingsCard({
  eventId,
  isOwnerOrManager,
  publicSlug,
  initialContactEmail,
  eventStatus,
}: PublicPageSettingsCardProps) {
  const [copied, setCopied] = useState(false);
  const [contactEmail, setContactEmail] = useState(initialContactEmail || "");
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [origin] = useState(() =>
    typeof window !== "undefined" ? window.location.origin : ""
  );

  const publicUrl = publicSlug ? `${origin || ""}/e/${publicSlug}` : null;

  function handleCopy() {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailStatus(null);

    startTransition(async () => {
      const res = await updateEventContactEmailAction({
        eventId,
        contactEmail: contactEmail.trim() || null,
      });

      if (res.success) {
        setEmailStatus("Public contact email updated.");
        setTimeout(() => setEmailStatus(null), 3000);
      } else {
        setError(res.error || "Failed to update contact email.");
      }
    });
  }

  return (
    <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Globe className="h-4 w-4 text-primary" />
          <span>Public Event Page & Contact Info</span>
        </CardTitle>
        <CardDescription>
          Share your public event page (/e/[slug]) and configure public organizer contact details.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Public Page Link Section */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Public Event URL
          </Label>
          {publicSlug ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 px-3 py-2 text-sm font-mono bg-muted/60 border border-border rounded-md select-all overflow-x-auto whitespace-nowrap">
                {publicUrl}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="gap-1.5 shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy Link</span>
                    </>
                  )}
                </Button>
                {eventStatus === "PUBLISHED" && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    asChild
                    className="gap-1.5 shrink-0"
                  >
                    <a href={publicUrl || "#"} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" />
                      <span>Open</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 text-sm text-muted-foreground bg-muted/40 border border-border rounded-md flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
              <span>
                A unique, permanent public slug will be automatically generated when this event is first published.
              </span>
            </div>
          )}
        </div>

        {/* Public Contact Email Section */}
        <div className="space-y-3 pt-2 border-t border-border/60">
          <div className="space-y-1">
            <Label htmlFor="contactEmail" className="text-sm font-medium flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              <span>Public Contact Email</span>
            </Label>
            <p className="text-xs text-muted-foreground">
              This email will be visible to everyone on your public event page for attendee inquiries.
            </p>
          </div>

          <form onSubmit={handleSaveEmail} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-lg">
            <Input
              id="contactEmail"
              type="email"
              placeholder="e.g. contact@myorganization.com"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              disabled={!isOwnerOrManager || isPending}
              className="text-sm"
            />
            {isOwnerOrManager && (
              <Button type="submit" size="sm" disabled={isPending} className="shrink-0">
                {isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Saving...
                  </>
                ) : (
                  "Save Email"
                )}
              </Button>
            )}
          </form>

          {emailStatus && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" />
              <span>{emailStatus}</span>
            </p>
          )}

          {error && (
            <p className="text-xs text-destructive font-medium flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{error}</span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

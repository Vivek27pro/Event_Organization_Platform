"use client";

import { useState, useTransition } from "react";
import {
  PRESET_ACCENT_COLORS,
  DEFAULT_ACCENT_COLOR,
  isValidHexColor,
  evaluateAccentContrast,
} from "@/features/events/customization";
import {
  updateEventCustomizationAction,
  resetEventCustomizationAction,
} from "@/features/events/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Paintbrush,
  Check,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Sun,
  Moon,
  Laptop,
  Image as ImageIcon,
  QrCode,
} from "lucide-react";

interface EventCustomizationCardProps {
  eventId: string;
  isOwnerOrManager: boolean;
  eventName: string;
  initialAccentColor: string | null;
  initialThemeMode: "LIGHT" | "DARK" | "SYSTEM" | string;
  initialTagline: string | null;
  initialBannerUrl: string | null;
}

export function EventCustomizationCard({
  eventId,
  isOwnerOrManager,
  eventName,
  initialAccentColor,
  initialThemeMode,
  initialTagline,
  initialBannerUrl,
}: EventCustomizationCardProps) {
  const [accentColor, setAccentColor] = useState(
    initialAccentColor || DEFAULT_ACCENT_COLOR
  );
  const [themeMode, setThemeMode] = useState<"LIGHT" | "DARK" | "SYSTEM">(
    (initialThemeMode as "LIGHT" | "DARK" | "SYSTEM") || "SYSTEM"
  );
  const [tagline, setTagline] = useState(initialTagline || "");
  const [bannerUrl, setBannerUrl] = useState(initialBannerUrl || "");
  const [confirmReset, setConfirmReset] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Validate hex and evaluate contrast in real-time
  const isHexValid = isValidHexColor(accentColor);
  const contrast = evaluateAccentContrast(
    isHexValid ? accentColor : DEFAULT_ACCENT_COLOR
  );

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (accentColor && !isValidHexColor(accentColor)) {
      setError("Accent color must be a valid 6-digit hex string (#RRGGBB).");
      return;
    }

    if (bannerUrl.trim() && !bannerUrl.trim().startsWith("https://")) {
      setError("Banner URL must use the secure https:// protocol.");
      return;
    }

    startTransition(async () => {
      const res = await updateEventCustomizationAction({
        eventId,
        accentColor: accentColor.trim().toUpperCase(),
        themeMode,
        tagline: tagline.trim() || null,
        bannerUrl: bannerUrl.trim() || null,
      });

      if (res.success) {
        setMessage("Event customization saved successfully.");
        setTimeout(() => setMessage(null), 3500);
      } else {
        setError(res.error || "Failed to update event customization.");
      }
    });
  }

  function handleReset() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await resetEventCustomizationAction(eventId);
      if (res.success) {
        setAccentColor(DEFAULT_ACCENT_COLOR);
        setThemeMode("SYSTEM");
        setTagline("");
        setConfirmReset(false);
        setMessage("Customization reset to default.");
        setTimeout(() => setMessage(null), 3500);
      } else {
        setError(res.error || "Failed to reset customization.");
      }
    });
  }

  return (
    <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <Paintbrush className="h-4 w-4 text-primary" />
              <span>Customize Event & Ticket Appearance</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Brand your public event pages and digital attendee tickets with custom themes, colors, and banner imagery.
            </CardDescription>
          </div>

          {isOwnerOrManager && (
            <div>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleReset}
                    disabled={isPending}
                    className="text-xs h-8"
                  >
                    Confirm Reset
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmReset(false)}
                    disabled={isPending}
                    className="text-xs h-8"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmReset(true)}
                  disabled={!isOwnerOrManager || isPending}
                  className="text-xs h-8 gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset to Default</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Accent Color Section */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold flex items-center justify-between">
              <span>Accent Color</span>
              <span className="text-xs text-muted-foreground font-mono">
                {accentColor.toUpperCase()}
              </span>
            </Label>

            {/* Preset Color Swatches */}
            <div className="flex flex-wrap items-center gap-2.5">
              {PRESET_ACCENT_COLORS.map((preset) => {
                const isSelected =
                  accentColor.toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setAccentColor(preset.hex)}
                    disabled={!isOwnerOrManager || isPending}
                    title={preset.name}
                    className={`h-8 w-8 rounded-full transition-transform flex items-center justify-center border-2 ${
                      isSelected
                        ? "scale-110 border-foreground shadow-md"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && (
                      <Check className="h-4 w-4 text-white drop-shadow-sm" />
                    )}
                  </button>
                );
              })}

              {/* Custom Hex Color Input */}
              <div className="flex items-center gap-2 ml-1">
                <input
                  type="color"
                  value={isHexValid ? accentColor : DEFAULT_ACCENT_COLOR}
                  onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                  disabled={!isOwnerOrManager || isPending}
                  className="h-8 w-8 rounded-md border border-border cursor-pointer p-0 bg-transparent"
                />
                <Input
                  type="text"
                  maxLength={7}
                  placeholder="#4F46E5"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value.trim().toUpperCase())}
                  disabled={!isOwnerOrManager || isPending}
                  className="w-24 h-8 text-xs font-mono"
                />
              </div>
            </div>

            {/* Accessibility WCAG AA Contrast Evaluation */}
            {contrast.warningMessage ? (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-semibold">Accessibility Notice</span>
                  <p>{contrast.warningMessage}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span>
                  High contrast ({contrast.contrastRatio}:1 ratio) with white text meets WCAG AA standards.
                </span>
              </p>
            )}
          </div>

          {/* Theme Mode Picker */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Theme Mode</Label>
            <div className="grid grid-cols-3 gap-2.5 max-w-sm">
              <button
                type="button"
                onClick={() => setThemeMode("SYSTEM")}
                disabled={!isOwnerOrManager || isPending}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  themeMode === "SYSTEM"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                <span>System</span>
              </button>

              <button
                type="button"
                onClick={() => setThemeMode("LIGHT")}
                disabled={!isOwnerOrManager || isPending}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  themeMode === "LIGHT"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Light</span>
              </button>

              <button
                type="button"
                onClick={() => setThemeMode("DARK")}
                disabled={!isOwnerOrManager || isPending}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  themeMode === "DARK"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Tagline Field */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="tagline" className="text-sm font-semibold">
                Event Tagline
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {tagline.length}/120
              </span>
            </div>
            <Input
              id="tagline"
              type="text"
              maxLength={120}
              placeholder="e.g. Join the premier gathering of web innovators and creators."
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              disabled={!isOwnerOrManager || isPending}
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">
              A catchy one-sentence summary shown prominently beneath the event title and on passes.
            </p>
          </div>

          {/* Banner Image URL (https only) */}
          <div className="space-y-1.5">
            <Label htmlFor="bannerUrl" className="text-sm font-semibold flex items-center gap-1.5">
              <ImageIcon className="h-4 w-4 text-primary" />
              <span>Banner Image URL (HTTPS)</span>
            </Label>
            <Input
              id="bannerUrl"
              type="url"
              placeholder="https://images.unsplash.com/photo-..."
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              disabled={!isOwnerOrManager || isPending}
              className="text-sm font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Direct HTTPS image link for the public header banner (e.g. Unsplash or CDN).
            </p>
          </div>

          {/* Live Previews Section */}
          <div className="pt-4 border-t border-border space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Live Preview
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Public Event Header Preview */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Public Event Page Header
                </span>
                <div
                  className={`border border-border rounded-xl overflow-hidden shadow-xs ${
                    themeMode === "DARK" ? "bg-slate-950 text-slate-100" : "bg-white text-slate-900"
                  }`}
                >
                  {bannerUrl.trim().startsWith("https://") ? (
                    <div className="h-24 w-full bg-muted overflow-hidden relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={bannerUrl}
                        alt="Preview banner"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      className="h-16 w-full opacity-80"
                      style={{ backgroundColor: accentColor }}
                    />
                  )}
                  <div className="p-4 space-y-2">
                    <p className="text-base font-extrabold truncate">{eventName}</p>
                    <p className="text-xs opacity-75 line-clamp-1">
                      {tagline || "Your event tagline appears here."}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        className="text-xs font-semibold px-3 py-1.5 rounded-md shadow-xs pointer-events-none"
                        style={{
                          backgroundColor: accentColor,
                          color: contrast.recommendedTextColor,
                        }}
                      >
                        Register Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Digital Ticket Card Preview */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Digital Ticket Pass
                </span>
                <div className="border border-border rounded-xl overflow-hidden shadow-xs bg-card">
                  <div
                    className="p-3 text-center"
                    style={{
                      backgroundColor: accentColor,
                      color: contrast.recommendedTextColor,
                    }}
                  >
                    <p className="text-xs font-bold uppercase tracking-wider truncate">
                      {eventName}
                    </p>
                  </div>
                  <div className="p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">General Admission</span>
                      <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded">
                        #A8F290B1
                      </span>
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <div className="h-10 w-10 border border-border bg-muted/40 rounded flex items-center justify-center text-muted-foreground shrink-0">
                        <QrCode className="h-6 w-6" />
                      </div>
                      <div className="truncate">
                        <p className="text-muted-foreground text-[11px]">Holder</p>
                        <p className="font-medium truncate">Alex Morgan</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Messages */}
          {message && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" />
              <span>{message}</span>
            </p>
          )}

          {error && (
            <p className="text-xs text-destructive font-medium flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{error}</span>
            </p>
          )}

          {/* Action Button */}
          {isOwnerOrManager && (
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isPending} className="gap-2">
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving Appearance...</span>
                  </>
                ) : (
                  <>
                    <Paintbrush className="h-4 w-4" />
                    <span>Save Customization</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

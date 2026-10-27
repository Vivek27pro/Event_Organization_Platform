"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  saveEventDraftAction,
  publishEventAction,
  createCustomCategoryAction,
} from "@/features/events/actions";
import {
  MapPin,
  Globe,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Save,
  Sparkles,
  Plus,
} from "lucide-react";
import type { EventFormInput } from "@/features/events/schemas";
import type { TemplateWizardPrefill } from "@/features/templates/registry";

const WIZARD_STEPS = [
  { id: 1, title: "Basics", desc: "Name & Category" },
  { id: 2, title: "Date & Location", desc: "Schedule & Mode" },
  { id: 3, title: "Audience", desc: "Capacity & Visibility" },
  { id: 4, title: "Requirements", desc: "Event Brief" },
  { id: 5, title: "Budget", desc: "Estimated Cost" },
  { id: 6, title: "Payment", desc: "Free or Paid" },
  { id: 7, title: "Preview", desc: "Review & Publish" },
] as const;

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
}

interface EventWizardProps {
  initialData?: Partial<EventFormInput>;
  categories: CategoryItem[];
  isEditing?: boolean;
  templatePrefill?: TemplateWizardPrefill | null;
}

export function EventWizard({
  initialData,
  categories: initialCategories,
  isEditing = false,
  templatePrefill,
}: EventWizardProps) {
  const router = useRouter();

  // Wizard Navigation
  const [currentStep, setCurrentStep] = useState(1);
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);

  // Form Fields
  const [id] = useState(initialData?.id || "");
  const [name, setName] = useState(initialData?.name || "");

  const initialCatId =
    initialData?.categoryId ||
    (templatePrefill
      ? initialCategories.find((c) => c.slug === templatePrefill.categorySlug)?.id
      : undefined) ||
    initialCategories[0]?.id ||
    "";
  const [categoryId, setCategoryId] = useState(initialCatId);
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [description, setDescription] = useState(
    initialData?.description || templatePrefill?.about || ""
  );
  const [bannerUrl, setBannerUrl] = useState(initialData?.bannerUrl || "");

  const [mode, setMode] = useState<"IN_PERSON" | "ONLINE" | "HYBRID">(
    initialData?.mode || (templatePrefill?.mode as "IN_PERSON" | "ONLINE" | "HYBRID") || "IN_PERSON"
  );
  const [startDate, setStartDate] = useState(initialData?.startDate || "");
  const [startTime, setStartTime] = useState(initialData?.startTime || "");
  const [endDate, setEndDate] = useState(initialData?.endDate || "");
  const [endTime, setEndTime] = useState(initialData?.endTime || "");
  const [venueName, setVenueName] = useState(initialData?.venueName || "");
  const [address, setAddress] = useState(initialData?.address || "");
  const [meetingUrl, setMeetingUrl] = useState(initialData?.meetingUrl || "");

  const [expectedAttendees, setExpectedAttendees] = useState(
    initialData?.expectedAttendees?.toString() ||
      (templatePrefill?.expectedAttendees ? templatePrefill.expectedAttendees.toString() : "")
  );
  const [maxCapacity, setMaxCapacity] = useState(initialData?.maxCapacity?.toString() || "");
  const [ageGroup, setAgeGroup] = useState(initialData?.ageGroup || "");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE" | "INVITE_ONLY">(initialData?.visibility || "PUBLIC");

  const [requirementsText, setRequirementsText] = useState(initialData?.requirementsText || "");
  const [totalBudgetRupees, setTotalBudgetRupees] = useState(initialData?.totalBudgetRupees?.toString() || "");
  const [paymentType, setPaymentType] = useState<"FREE" | "PAID">(initialData?.paymentType || "FREE");

  // Interaction State
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const isDirtyRef = useRef(false);

  // Unsaved changes prompt
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  function getFormData(): EventFormInput {
    return {
      id: id || undefined,
      name,
      categoryId: isCustomCategory ? undefined : categoryId,
      newCategoryName: isCustomCategory ? newCategoryName : undefined,
      description,
      bannerUrl: bannerUrl || undefined,
      mode,
      startDate: startDate || undefined,
      startTime: startTime || undefined,
      endDate: endDate || undefined,
      endTime: endTime || undefined,
      venueName: venueName || undefined,
      address: address || undefined,
      meetingUrl: meetingUrl || undefined,
      expectedAttendees: expectedAttendees ? parseInt(expectedAttendees, 10) : undefined,
      maxCapacity: maxCapacity ? parseInt(maxCapacity, 10) : undefined,
      ageGroup: ageGroup || undefined,
      visibility,
      requirementsText: requirementsText || undefined,
      totalBudgetRupees: totalBudgetRupees ? parseFloat(totalBudgetRupees) : undefined,
      paymentType,
      templateSlug: templatePrefill?.templateSlug,
    };
  }

  async function handleAddCustomCategory() {
    if (!newCategoryName || newCategoryName.trim().length < 2) {
      setErrorMessage("Custom category name must be at least 2 characters.");
      return;
    }

    setIsAddingCategory(true);
    setErrorMessage(null);

    try {
      const res = await createCustomCategoryAction(newCategoryName);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to create custom category.");
      } else if (res.data) {
        const createdCat: CategoryItem = {
          id: res.data.id,
          name: res.data.name,
          slug: res.data.name.toLowerCase().replace(/\s+/g, "-"),
          isSystem: false,
        };
        setCategories((prev) => [...prev, createdCat]);
        setCategoryId(res.data.id);
        setIsCustomCategory(false);
        setNewCategoryName("");
        setSuccessMessage("Custom category added!");
      }
    } catch {
      setErrorMessage("Failed to add custom category.");
    } finally {
      setIsAddingCategory(false);
    }
  }

  async function handleSaveDraft() {
    if (!name || name.trim().length === 0) {
      setErrorMessage("An event name is required to save a draft.");
      setCurrentStep(1);
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSavingDraft(true);

    try {
      const res = await saveEventDraftAction(getFormData());
      if (!res.success) {
        setErrorMessage(res.error || "Failed to save draft.");
      } else {
        isDirtyRef.current = false;
        setSuccessMessage(res.message || "Draft saved successfully!");
        if (!id && res.data?.eventId) {
          router.push(
            `/dashboard/events/${res.data.eventId}${
              templatePrefill ? `?template=${templatePrefill.templateSlug}` : ""
            }`
          );
        }
      }
    } catch {
      setErrorMessage("Failed to save draft.");
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handlePublish() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsPublishing(true);

    try {
      const res = await publishEventAction(getFormData());
      if (!res.success) {
        setErrorMessage(res.error || "Failed to publish event.");
      } else {
        isDirtyRef.current = false;
        setSuccessMessage("Event published successfully!");
        if (res.data?.eventId) {
          router.push(`/dashboard/events/${res.data.eventId}`);
        } else {
          router.push("/dashboard/events");
        }
      }
    } catch {
      setErrorMessage("Failed to publish event.");
    } finally {
      setIsPublishing(false);
    }
  }

  const selectedCategoryName = isCustomCategory
    ? newCategoryName || "Custom Category"
    : categories.find((c) => c.id === categoryId)?.name || "Not selected";

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      {/* Wizard Header & Progress Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isEditing ? `Edit Event: ${name || "Untitled"}` : "Create New Event"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Step {currentStep} of {WIZARD_STEPS.length}: {WIZARD_STEPS[currentStep - 1].title}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveDraft}
              disabled={isSavingDraft || isPublishing}
            >
              {isSavingDraft ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-1.5" />
                  Save Draft
                </>
              )}
            </Button>

            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/events">Cancel</Link>
            </Button>
          </div>
        </div>

        {/* Multi-step Stepper */}
        <div className="grid grid-cols-7 gap-1 bg-muted p-1 rounded-xl">
          {WIZARD_STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStep(step.id)}
                className={`py-2 px-1 text-center rounded-lg transition-all text-xs font-medium truncate ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                    : isCompleted
                    ? "bg-card text-foreground hover:bg-card/80"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="hidden sm:inline mr-1">{step.id}.</span>
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages */}
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-sm text-destructive">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMessage}</div>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">{successMessage}</div>
        </div>
      )}

      {/* Started from Template Notice */}
      {templatePrefill && (
        <div className="flex items-center gap-2.5 rounded-lg border border-primary/20 bg-primary/5 p-3.5 text-sm text-foreground">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <p>
            Started from the <strong>{templatePrefill.templateName}</strong> template. All details are suggestions and remain completely editable.
          </p>
        </div>
      )}

      {/* Step Form Cards */}
      <Card className="shadow-sm">
        {/* STEP 1: BASICS */}
        {currentStep === 1 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Event Basics</CardTitle>
              <CardDescription>
                Provide the foundational details for your event.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-semibold">
                  Event Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Annual Tech Symposium 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">
                    Category <span className="text-destructive">*</span>
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-primary"
                    onClick={() => setIsCustomCategory(!isCustomCategory)}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    {isCustomCategory ? "Choose existing category" : "Add custom category"}
                  </Button>
                </div>

                {!isCustomCategory ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {categories.map((cat) => {
                      const isSelected = categoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoryId(cat.id)}
                          className={`p-3 rounded-lg border text-left text-xs transition-all ${
                            isSelected
                              ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary"
                              : "border-border hover:bg-muted/50 text-foreground"
                          }`}
                        >
                          <div className="truncate">{cat.name}</div>
                          <span className="text-[10px] text-muted-foreground">
                            {cat.isSystem ? "System" : "Custom"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 p-3.5 rounded-lg border border-primary/20 bg-primary/5">
                    <Label htmlFor="newCategoryName" className="text-xs font-medium">
                      New Category Name (2-40 characters)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="newCategoryName"
                        placeholder="e.g. Hackathon, Pop-Up Market"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        maxLength={40}
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddCustomCategory}
                        disabled={isAddingCategory}
                      >
                        {isAddingCategory ? "Saving..." : "Create"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Event Description</Label>
                <Textarea
                  id="description"
                  rows={4}
                  placeholder="Describe your event, agenda, special highlights..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bannerUrl">Banner Image URL (Stub)</Label>
                <Input
                  id="bannerUrl"
                  type="url"
                  placeholder="https://example.com/banner.jpg"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Provide an image URL. Direct file upload will be enabled in future phases.
                </p>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 2: DATE & LOCATION */}
        {currentStep === 2 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Date & Location</CardTitle>
              <CardDescription>
                Specify when and where the event takes place. Dates are saved in UTC.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Event Format / Mode</Label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { value: "IN_PERSON", label: "In-Person", icon: MapPin },
                    { value: "ONLINE", label: "Online", icon: Globe },
                    { value: "HYBRID", label: "Hybrid", icon: Sparkles },
                  ].map((item) => {
                    const isSelected = mode === item.value;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setMode(item.value as "IN_PERSON" | "ONLINE" | "HYBRID")}
                        className={`p-3.5 rounded-lg border flex flex-col items-center gap-2 text-center text-sm transition-all ${
                          isSelected
                            ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary"
                            : "border-border hover:bg-muted/50 text-foreground"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date (Optional)</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time (Optional)</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              {(mode === "IN_PERSON" || mode === "HYBRID") && (
                <div className="space-y-4 pt-2 border-t border-border">
                  <div className="space-y-2">
                    <Label htmlFor="venueName">Venue Name</Label>
                    <Input
                      id="venueName"
                      placeholder="e.g. Grand Palace Hotel, Main Auditorium"
                      value={venueName}
                      onChange={(e) => setVenueName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Physical Address</Label>
                    <Input
                      id="address"
                      placeholder="Street address, city, state, postal code"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {(mode === "ONLINE" || mode === "HYBRID") && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <Label htmlFor="meetingUrl">
                    Online Meeting / Stream URL {mode === "ONLINE" && <span className="text-destructive">*</span>}
                  </Label>
                  <Input
                    id="meetingUrl"
                    type="url"
                    placeholder="https://zoom.us/j/... or Google Meet URL"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                  />
                </div>
              )}
            </CardContent>
          </>
        )}

        {/* STEP 3: AUDIENCE */}
        {currentStep === 3 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Audience & Capacity</CardTitle>
              <CardDescription>
                Define estimated attendance, capacity caps, and event privacy.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="expectedAttendees">Expected Attendees</Label>
                  <Input
                    id="expectedAttendees"
                    type="number"
                    min="0"
                    placeholder="e.g. 150"
                    value={expectedAttendees}
                    onChange={(e) => setExpectedAttendees(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxCapacity">Maximum Venue Capacity</Label>
                  <Input
                    id="maxCapacity"
                    type="number"
                    min="0"
                    placeholder="e.g. 200"
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ageGroup">Target Age Group (Optional)</Label>
                <Input
                  id="ageGroup"
                  placeholder="e.g. All ages, 18+, Kids (5-12)"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                />
              </div>

              <div className="space-y-2 pt-2">
                <Label className="text-sm font-semibold">Event Visibility</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { value: "PUBLIC", label: "Public", desc: "Visible to everyone, indexable" },
                    { value: "PRIVATE", label: "Private", desc: "Only visible with direct link" },
                    { value: "INVITE_ONLY", label: "Invite Only", desc: "Restricted to invited guests" },
                  ].map((item) => {
                    const isSelected = visibility === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setVisibility(item.value as "PUBLIC" | "PRIVATE" | "INVITE_ONLY")}
                        className={`p-3 rounded-lg border text-left text-xs transition-all ${
                          isSelected
                            ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary"
                            : "border-border hover:bg-muted/50 text-foreground"
                        }`}
                      >
                        <div className="font-semibold">{item.label}</div>
                        <div className="text-muted-foreground text-[11px] mt-1">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 4: REQUIREMENTS */}
        {currentStep === 4 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Event Requirements & Details</CardTitle>
              <CardDescription>
                Tell us about your event plans, equipment needs, catering, or special requests.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="requirementsText" className="text-sm font-semibold">
                  Tell us about your event
                </Label>
                <Textarea
                  id="requirementsText"
                  rows={8}
                  placeholder="Share details like sound/AV equipment, stage setup, catering choices, photographer needs, guest flow, etc. In Phase 8, our AI co-pilot will analyze this to generate customized checklists and vendor recommendations."
                  value={requirementsText}
                  onChange={(e) => setRequirementsText(e.target.value)}
                />
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 5: BUDGET */}
        {currentStep === 5 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Event Budget</CardTitle>
              <CardDescription>
                Set an overall estimated budget in Rupees. Category breakdown will be added in Phase 4.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 max-w-sm">
                <Label htmlFor="totalBudgetRupees" className="text-sm font-semibold flex items-center gap-1.5">
                  <IndianRupee className="h-4 w-4 text-primary" />
                  <span>Total Budget (in ₹ Rupees)</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-muted-foreground text-sm">₹</span>
                  <Input
                    id="totalBudgetRupees"
                    type="number"
                    min="0"
                    placeholder="50000"
                    className="pl-7"
                    value={totalBudgetRupees}
                    onChange={(e) => setTotalBudgetRupees(e.target.value)}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Stored securely in paise (1 ₹ = 100 paise) to prevent floating point inaccuracies.
                </p>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 6: PAYMENT */}
        {currentStep === 6 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Ticketing & Payment Model</CardTitle>
              <CardDescription>
                Choose whether attendees attend for free or purchase tickets. Ticket tiers and pricing come in Phase 6.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                {[
                  {
                    value: "FREE",
                    label: "Free Event",
                    desc: "Guests RSVP and register without paying any admission fee.",
                  },
                  {
                    value: "PAID",
                    label: "Paid Event",
                    desc: "Attendees will buy tickets online (Razorpay integration configured in Phase 6).",
                  },
                ].map((item) => {
                  const isSelected = paymentType === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setPaymentType(item.value as "FREE" | "PAID")}
                      className={`p-4 rounded-xl border text-left text-sm transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary"
                          : "border-border hover:bg-muted/50 text-foreground"
                      }`}
                    >
                      <div className="font-semibold text-base">{item.label}</div>
                      <div className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 7: PREVIEW & PUBLISH */}
        {currentStep === 7 && (
          <>
            <CardHeader>
              <CardTitle className="text-lg">Review & Publish</CardTitle>
              <CardDescription>
                Confirm your event details below. You can save as draft anytime or publish immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted/30 p-5 rounded-xl border border-border">
                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Event Name</span>
                    <p className="text-lg font-bold text-foreground">{name || "Untitled Event"}</p>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Category</span>
                    <p className="text-sm font-medium text-foreground">{selectedCategoryName}</p>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Format & Visibility</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline">{mode}</Badge>
                      <Badge variant="secondary">{visibility}</Badge>
                      <Badge variant={paymentType === "FREE" ? "secondary" : "default"}>
                        {paymentType}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Date & Time</span>
                    <p className="text-sm font-medium text-foreground">
                      {startDate ? `${startDate} at ${startTime || "00:00"}` : "Not specified"}
                      {endDate && ` to ${endDate} ${endTime || ""}`}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Location / Link</span>
                    <p className="text-sm font-medium text-foreground">
                      {mode === "ONLINE"
                        ? meetingUrl || "No meeting link"
                        : venueName || address || "No venue specified"}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">Total Budget</span>
                    <p className="text-sm font-medium text-foreground">
                      {totalBudgetRupees ? `₹ ${parseFloat(totalBudgetRupees).toLocaleString("en-IN")}` : "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              {description && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase font-semibold">Description</span>
                  <p className="text-sm text-foreground bg-card p-3 rounded-lg border border-border">
                    {description}
                  </p>
                </div>
              )}

              {requirementsText && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase font-semibold">Requirements Note</span>
                  <p className="text-sm text-foreground bg-card p-3 rounded-lg border border-border">
                    {requirementsText}
                  </p>
                </div>
              )}
            </CardContent>
          </>
        )}

        {/* Wizard Footer Controls */}
        <CardFooter className="flex items-center justify-between border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
            disabled={currentStep === 1}
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back
          </Button>

          <div className="flex items-center gap-2">
            {currentStep < 7 ? (
              <Button
                type="button"
                onClick={() => setCurrentStep((prev) => Math.min(7, prev + 1))}
              >
                Next Step
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSaveDraft}
                  disabled={isSavingDraft || isPublishing}
                >
                  {isSavingDraft ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      Saving...
                    </>
                  ) : (
                    "Save as Draft"
                  )}
                </Button>

                <Button
                  type="button"
                  onClick={handlePublish}
                  disabled={isSavingDraft || isPublishing}
                  className="bg-primary text-primary-foreground font-semibold"
                >
                  {isPublishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-1.5" />
                      Publish Event
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

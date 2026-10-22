import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicFormView, type PublicFormField } from "@/components/forms/public-form-view";
import { FileQuestion, Lock } from "lucide-react";
import { MAX_RESPONSES_HARD_CAP } from "@/features/forms/schemas";

interface PublicFormPageProps {
  params: Promise<{ publicId: string }>;
}

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { publicId } = await params;

  const form = await prisma.form.findUnique({
    where: { publicId },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      event: {
        select: {
          name: true,
          status: true,
          suspendedAt: true,
          startsAt: true,
        },
      },
      _count: {
        select: { responses: true },
      },
    },
  });

  // Generic "Form not found" message for wrong or unknown links or suspended events
  if (!form || form.event.suspendedAt) {
    return (
      <div className="min-h-screen bg-muted/20 flex flex-col items-center justify-center p-4 sm:p-6">
        <Card className="max-w-md w-full text-center border-border shadow-md">
          <CardHeader className="pb-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-2">
              <FileQuestion className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl font-bold text-foreground">
              Form Not Found
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground mt-1">
              The link you followed may be incorrect, or the form may have been removed.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Check if form is closed / event cancelled / expired / at capacity
  const isCancelled = form.event.status === "CANCELLED";
  const isNotPublished = form.status !== "PUBLISHED";
  const isPastClosesAt = form.closesAt ? new Date() > new Date(form.closesAt) : false;
  const isMaxResponsesReached =
    form.maxResponses !== null && form._count.responses >= form.maxResponses;
  const isHardCapReached = form._count.responses >= MAX_RESPONSES_HARD_CAP;

  if (isCancelled || isNotPublished || isPastClosesAt || isMaxResponsesReached || isHardCapReached) {
    return (
      <div className="min-h-screen bg-muted/20 flex flex-col items-center justify-center p-4 sm:p-6">
        <Card className="max-w-md w-full text-center border-border shadow-md">
          <CardHeader className="pb-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-600 mb-2">
              <Lock className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl font-bold text-foreground">
              Form Closed
            </CardTitle>
            <CardDescription className="text-sm font-medium text-foreground/80 mt-1">
              {form.event.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              This form is no longer accepting responses.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Map public fields (strip internal DB metadata)
  const publicFields: PublicFormField[] = form.fields.map((f) => ({
    id: f.id,
    label: f.label,
    type: f.type,
    required: f.required,
    helpText: f.helpText,
    placeholder: f.placeholder,
    options: Array.isArray(f.options) ? (f.options as string[]) : null,
  }));

  return (
    <PublicFormView
      publicId={form.publicId}
      eventName={form.event.name}
      eventDate={form.event.startsAt}
      title={form.title}
      description={form.description}
      fields={publicFields}
      closesAt={form.closesAt}
    />
  );
}

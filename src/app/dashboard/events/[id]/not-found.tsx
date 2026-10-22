import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CalendarX2, ArrowLeft } from "lucide-react";

export default function WorkspaceNotFound() {
  return (
    <div className="flex-1 min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full space-y-6">
        <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground border border-border">
          <CalendarX2 className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Event Not Found
          </h1>
          <p className="text-sm text-muted-foreground">
            This event does not exist, has been deleted, or you are not an authorized member of its team.
          </p>
        </div>

        <div className="pt-2">
          <Button asChild variant="default" className="min-h-[44px]">
            <Link href="/dashboard/events">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Return to Events
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

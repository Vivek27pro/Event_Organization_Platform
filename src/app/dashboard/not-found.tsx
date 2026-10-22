import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileQuestion, LayoutDashboard } from "lucide-react";

export default function DashboardNotFound() {
  return (
    <div className="flex-1 min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full space-y-6">
        <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground border border-border">
          <FileQuestion className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Page Not Found
          </h1>
          <p className="text-sm text-muted-foreground">
            The dashboard page or resource you requested does not exist or you do not have permission to view it.
          </p>
        </div>

        <div className="pt-2">
          <Button asChild variant="default" className="min-h-[44px]">
            <Link href="/dashboard">
              <LayoutDashboard className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

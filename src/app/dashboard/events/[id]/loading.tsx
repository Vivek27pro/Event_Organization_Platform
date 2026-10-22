import { Loader2 } from "lucide-react";

export default function WorkspaceLoading() {
  return (
    <div className="flex-1 min-h-[50vh] flex flex-col items-center justify-center p-12 text-center">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          Loading event workspace...
        </p>
      </div>
    </div>
  );
}

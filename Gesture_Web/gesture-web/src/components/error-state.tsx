import { AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <Card className="flex items-start gap-3 border-destructive/30 bg-destructive/5 p-4 text-sm">
      <AlertCircle className="mt-1.5 h-4 w-4 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1 mt-1.5">
        <div className="font-medium text-foreground ">Couldn't reach the server</div>
        {/* <div className="mt-0.5 text-xs text-muted-foreground">{msg}</div> */}
      </div>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>
      ) : null}
    </Card>
  );
}

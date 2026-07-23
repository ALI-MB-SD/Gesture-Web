import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { type ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col items-center gap-3 border-dashed py-14 text-center", className)}>
      {icon ? <div className="text-muted-foreground/70">{icon}</div> : null}
      <div className="space-y-1">
        <div className="text-sm font-medium">{title}</div>
        {description ? <div className="mx-auto max-w-sm text-xs text-muted-foreground">{description}</div> : null}
      </div>
      {action}
    </Card>
  );
}

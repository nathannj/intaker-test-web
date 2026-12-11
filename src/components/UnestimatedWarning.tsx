import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_CLASSES } from "@/lib/sprintInsights";

interface UnestimatedWarningProps {
  count: number;
  className?: string;
}

/**
 * Small warning shown wherever a sprint's points are summarised. Unestimated tasks count as 0 points,
 * so planned totals, progress and health all understate the real load until they're estimated.
 */
export function UnestimatedWarning({ count, className }: UnestimatedWarningProps) {
  if (count <= 0) return null;
  const tasks = count === 1 ? "1 task" : `${count} tasks`;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES.warn,
        className,
      )}
      title={`${tasks} without story points count as 0, so planned points and health may understate the real load.`}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden />
      {tasks} unestimated
    </span>
  );
}

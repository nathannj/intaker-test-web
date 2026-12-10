import { Progress } from "@/components/ui/progress";
import type { SprintPointsSummary } from "@/lib/storyPoints";

interface SprintProgressProps {
  summary: SprintPointsSummary;
}

/** Sprint header strip: completed vs committed story points, with a progress bar. */
export function SprintProgress({ summary }: SprintProgressProps) {
  const { total, completed, percent, unestimatedCount } = summary;
  const label = `${completed}/${total} points completed (${percent}%)`;

  return (
    <div className="px-6 py-2.5 border-b flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Progress</span>
      <Progress
        value={percent}
        className="h-2 w-full max-w-xs flex-1 min-w-[120px]"
        aria-label="Story points completed"
        aria-valuetext={label}
      />
      <span className="text-sm font-medium tabular-nums" aria-live="polite">
        {label}
      </span>
      {unestimatedCount > 0 && (
        <span className="text-xs text-muted-foreground">
          {unestimatedCount} {unestimatedCount === 1 ? "task" : "tasks"} unestimated
        </span>
      )}
    </div>
  );
}

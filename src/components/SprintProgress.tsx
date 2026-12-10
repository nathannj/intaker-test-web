import { Progress } from "@/components/ui/progress";
import { SprintHealthBadge } from "@/components/SprintHealthBadge";
import type { SprintInsightDto } from "@/lib/api";
import type { SprintPointsSummary } from "@/lib/storyPoints";

interface SprintProgressProps {
  summary: SprintPointsSummary;
  /** Health of this sprint from the insights API; omitted while it loads or if it failed. */
  insight?: SprintInsightDto | null;
}

/**
 * Sprint header strip. The progress bar comes from the live board, so drags and estimate edits show
 * instantly; the health verdict comes from the API (one set of rules) and refreshes after each change.
 */
export function SprintProgress({ summary, insight }: SprintProgressProps) {
  const { total, completed, percent, unestimatedCount } = summary;
  const label = `${completed}/${total} points completed (${percent}%)`;

  return (
    <div className="px-6 py-2.5 border-b space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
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
        {insight?.suggestedPoints != null && (
          <span
            className="text-xs text-muted-foreground sm:ml-auto"
            title={`Based on the team's finished sprints: usually ${insight.suggestedMinPoints}–${insight.suggestedMaxPoints} points for a sprint this long.`}
          >
            Typical capacity <span className="font-medium text-foreground tabular-nums">~{insight.suggestedPoints} pts</span>
          </span>
        )}
      </div>
      {insight && (
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Health</span>
          <SprintHealthBadge health={insight.health} phase={insight.phase} />
          <span className="text-xs text-muted-foreground truncate" title={insight.healthReason}>
            {insight.healthReason}
          </span>
        </div>
      )}
    </div>
  );
}

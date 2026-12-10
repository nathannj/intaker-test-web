import { Gauge } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { SprintInsightsDto } from "@/lib/api";
import { sprintDurationDays, suggestCapacity } from "@/lib/sprintInsights";

interface CapacityHintProps {
  insights: SprintInsightsDto | undefined;
  loading: boolean;
  failed: boolean;
  startDate: string;
  endDate: string;
}

/**
 * "How much should we plan?" guidance while creating a sprint, scaled to the chosen dates.
 * Advisory only: it never blocks creating the sprint.
 */
export function CapacityHint({ insights, loading, failed, startDate, endDate }: CapacityHintProps) {
  if (failed) return null; // The suggestion is a nice-to-have; don't get in the way of creating a sprint.
  if (loading) return <Skeleton className="h-14 w-full" />;
  if (!insights) return null;

  const days = startDate && endDate ? sprintDurationDays(startDate, endDate) : null;
  const capacity = suggestCapacity(insights.baseline, days);

  let body: React.ReactNode;
  if (!insights.baseline) {
    body = (
      <>
        No suggestion yet: {insights.teamName} needs at least two finished sprints with estimated tasks before we can
        tell what it typically completes.
      </>
    );
  } else if (!capacity) {
    body = <>Pick the dates to see how many story points {insights.teamName} typically completes in a sprint that long.</>;
  } else {
    body = (
      <>
        Plan around <span className="font-semibold text-foreground tabular-nums">~{capacity.suggested} points</span> for
        these {days} days. {insights.teamName} usually completes {capacity.min}–{capacity.max} in that time, based on its
        last {insights.baseline.sprintsConsidered} finished sprints.
      </>
    );
  }

  return (
    <div className="flex gap-2.5 rounded-md border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground" aria-live="polite">
      <Gauge className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
      <p>
        <span className="block text-xs font-semibold uppercase tracking-wider mb-0.5">Suggested capacity</span>
        {body}
      </p>
    </div>
  );
}

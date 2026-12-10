import type { CapacityBaselineDto, SprintHealth, SprintPhase, TrendDirection } from "@/lib/api";

/** Query key prefix for sprint insights; invalidate it after anything that changes tasks or sprints. */
export const SPRINT_INSIGHTS_KEY = "sprint-insights";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Sprint length in calendar days, counting both the start and end date. Matches the API's rule
 * (end dates are inclusive), so the suggestion shown while creating a sprint lines up with the
 * suggestion the API makes once it exists. Accepts "YYYY-MM-DD" or full ISO strings.
 */
export function sprintDurationDays(startDate: string, endDate: string): number | null {
  const start = Date.parse(startDate.slice(0, 10));
  const end = Date.parse(endDate.slice(0, 10));
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / DAY_MS) + 1;
}

export interface CapacitySuggestion {
  suggested: number;
  min: number;
  max: number;
}

/** Typical capacity for a sprint of `days`, from the team's points-per-day baseline. */
export function suggestCapacity(baseline: CapacityBaselineDto | null, days: number | null): CapacitySuggestion | null {
  if (!baseline || !days) return null;
  return {
    suggested: Math.round(baseline.medianPointsPerDay * days),
    min: Math.round(baseline.minPointsPerDay * days),
    max: Math.round(baseline.maxPointsPerDay * days),
  };
}

export type Tone = "good" | "warn" | "bad" | "neutral";

export interface HealthDisplay {
  label: string;
  tone: Tone;
}

/** Wording depends on the phase: a finished sprint "delivered", a running one is "on track". */
export function describeHealth(health: SprintHealth, phase: SprintPhase): HealthDisplay {
  switch (health) {
    case "Healthy":
      return { label: phase === "Closed" ? "Delivered" : phase === "Active" ? "On track" : "Healthy", tone: "good" };
    case "AtRisk":
      return { label: "At risk", tone: "warn" };
    case "Overcommitted":
      return { label: "Overcommitted", tone: "bad" };
    case "UnderDelivered":
      return { label: "Under-delivered", tone: "warn" };
    default:
      return { label: "Not enough data", tone: "neutral" };
  }
}

export function describeTrend(direction: TrendDirection): HealthDisplay {
  switch (direction) {
    case "Improving":
      return { label: "Improving", tone: "good" };
    case "Declining":
      return { label: "Declining", tone: "bad" };
    case "Stable":
      return { label: "Stable", tone: "neutral" };
    default:
      return { label: "Not enough history", tone: "neutral" };
  }
}

/** 0.854 -> "85%"; null -> "—". */
export function formatPercent(ratio: number | null | undefined): string {
  return ratio == null ? "—" : `${Math.round(ratio * 100)}%`;
}

/** +0.278 -> "+28%", -0.1 -> "−10%". */
export function formatChange(ratio: number | null | undefined): string {
  if (ratio == null) return "—";
  const pct = Math.round(ratio * 100);
  return pct > 0 ? `+${pct}%` : pct < 0 ? `−${Math.abs(pct)}%` : "0%";
}

/** Badge colours per tone. Uses the app's theme tokens where it has them (destructive, warning). */
export const TONE_CLASSES: Record<Tone, string> = {
  good: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  warn: "border-[hsl(var(--warning)/0.35)] bg-[hsl(var(--warning)/0.12)] text-[hsl(var(--warning-foreground))]",
  bad: "border-destructive/30 bg-destructive/10 text-destructive",
  neutral: "border-border bg-muted text-muted-foreground",
};

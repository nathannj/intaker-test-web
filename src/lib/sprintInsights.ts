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

// ---- Range, filtering and paging for the Insights page ----
// A team has roughly 26 sprints a year, so the API returns all of them and these run in the browser.

export type SprintRange = "last6" | "last12" | "6m" | "12m" | "all";

export const SPRINT_RANGES: { value: SprintRange; label: string }[] = [
  { value: "last6", label: "Last 6 sprints" },
  { value: "last12", label: "Last 12 sprints" },
  { value: "6m", label: "Last 6 months" },
  { value: "12m", label: "Last 12 months" },
  { value: "all", label: "All time" },
];

/** About six months of two-week sprints: enough to see a trend while the chart stays readable. */
export const DEFAULT_SPRINT_RANGE: SprintRange = "last12";

/** Beyond this the chart's bars become slivers; the table still lists everything in range. */
export const CHART_MAX_SPRINTS = 26;

interface DatedSprint {
  phase: SprintPhase;
  endDate: string;
}

/**
 * Sprints that have started (active or closed) within the range, oldest first. Upcoming sprints are not part
 * of any range: they have no history yet, so callers show them separately.
 */
export function sprintsInRange<T extends DatedSprint>(sprints: T[], range: SprintRange, now: Date = new Date()): T[] {
  const started = sprints.filter((s) => s.phase !== "Upcoming");
  switch (range) {
    case "last6":
      return started.slice(-6);
    case "last12":
      return started.slice(-12);
    case "6m":
    case "12m": {
      const since = new Date(now);
      since.setMonth(since.getMonth() - (range === "6m" ? 6 : 12));
      // Any sprint that was still running at the start of the window counts.
      return started.filter((s) => Date.parse(s.endDate) >= since.getTime());
    }
    default:
      return started;
  }
}

export type HealthFilter = "all" | "attention" | SprintHealth;

export const HEALTH_FILTERS: { value: HealthFilter; label: string }[] = [
  { value: "all", label: "Any health" },
  { value: "attention", label: "Needs attention" },
  { value: "Overcommitted", label: "Overcommitted" },
  { value: "UnderDelivered", label: "Under-delivered" },
  { value: "AtRisk", label: "At risk" },
  { value: "Healthy", label: "Healthy / delivered" },
  { value: "NotEnoughData", label: "Not enough data" },
];

const NEEDS_ATTENTION: SprintHealth[] = ["Overcommitted", "UnderDelivered", "AtRisk"];

interface FilterableSprint {
  name: string;
  health: SprintHealth;
}

export function filterSprints<T extends FilterableSprint>(sprints: T[], query: string, health: HealthFilter): T[] {
  const q = query.trim().toLowerCase();
  return sprints.filter(
    (s) =>
      (q === "" || s.name.toLowerCase().includes(q)) &&
      (health === "all" || (health === "attention" ? NEEDS_ATTENTION.includes(s.health) : s.health === health)),
  );
}

export interface Page<T> {
  items: T[];
  /** 1-based, clamped to the available pages. */
  page: number;
  pageCount: number;
  /** 1-based index of the first and last item shown; 0 when empty. */
  from: number;
  to: number;
  total: number;
}

export function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    page: current,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: start + pageItems.length,
    total,
  };
}

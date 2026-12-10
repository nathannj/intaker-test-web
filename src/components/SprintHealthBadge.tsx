import { cn } from "@/lib/utils";
import type { SprintHealth, SprintPhase } from "@/lib/api";
import { describeHealth, TONE_CLASSES } from "@/lib/sprintInsights";

interface SprintHealthBadgeProps {
  health: SprintHealth;
  phase: SprintPhase;
  className?: string;
}

/** Coloured pill with the sprint's health verdict. Pair it with the reason text; colour is never the only signal. */
export function SprintHealthBadge({ health, phase, className }: SprintHealthBadgeProps) {
  const { label, tone } = describeHealth(health, phase);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

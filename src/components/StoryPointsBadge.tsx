import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  formatStoryPoints,
  parseStoryPoints,
  STORY_POINT_PRESETS,
  STORY_POINTS_MAX,
  STORY_POINTS_MIN,
} from "@/lib/storyPoints";

interface StoryPointsBadgeProps {
  value: number | null;
  /** Called with the new value (or null to clear). The parent handles the API call and rollback. */
  onChange: (value: number | null) => void;
}

/**
 * The popover is portaled, but React still bubbles its events through the component tree
 * to the card. Stop them here so editing never opens the task modal or starts a drag.
 */
const stop = (e: SyntheticEvent) => e.stopPropagation();

export function StoryPointsBadge({ value, onChange }: StoryPointsBadgeProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = parseStoryPoints(draft);

  useEffect(() => {
    if (open) setDraft(value?.toString() ?? "");
  }, [open, value]);

  const commit = (next: number | null) => {
    setOpen(false);
    if (next !== value) onChange(next);
  };

  const unestimated = value == null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={stop}
          onMouseDown={stop}
          onKeyDown={stop}
          className={cn(
            "inline-flex h-5 min-w-[1.75rem] shrink-0 items-center justify-center rounded-full border px-1.5 text-[11px] font-semibold tabular-nums transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            unestimated
              ? "border-dashed border-muted-foreground/40 text-muted-foreground hover:border-primary/60 hover:text-primary"
              : "border-transparent bg-primary/10 text-primary hover:bg-primary/20",
          )}
          aria-label={unestimated ? "Story points: unestimated. Click to estimate" : `Story points: ${value}. Click to change`}
          title={unestimated ? "Unestimated — click to set story points" : "Story points — click to change"}
        >
          {formatStoryPoints(value)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-60 p-3"
        onClick={stop}
        onMouseDown={stop}
        onPointerDown={stop}
        onKeyDown={stop}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
          inputRef.current?.select();
        }}
      >
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (parsed.ok) commit(parsed.value);
          }}
        >
          <p className="text-xs font-medium text-muted-foreground">Story points</p>
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              placeholder="—"
              className="h-8"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-invalid={!parsed.ok}
              aria-label={`Story points, ${STORY_POINTS_MIN} to ${STORY_POINTS_MAX}`}
            />
            <Button type="submit" size="sm" className="h-8" disabled={!parsed.ok}>
              Save
            </Button>
          </div>
          {!parsed.ok && <p className="text-xs text-destructive">{parsed.error}</p>}
          <div className="flex flex-wrap gap-1">
            {STORY_POINT_PRESETS.map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={p === value ? "default" : "outline"}
                className="h-7 w-8 px-0 text-xs tabular-nums"
                onClick={() => commit(p)}
              >
                {p}
              </Button>
            ))}
          </div>
          {!unestimated && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 w-full text-xs text-muted-foreground"
              onClick={() => commit(null)}
            >
              Clear estimate
            </Button>
          )}
        </form>
      </PopoverContent>
    </Popover>
  );
}

import type { SprintBoardDto } from "@/lib/api";

export const STORY_POINTS_MIN = 1;
export const STORY_POINTS_MAX = 100;

/** Common estimates offered as one-click choices. Any whole number 1-100 is allowed. */
export const STORY_POINT_PRESETS = [1, 2, 3, 5, 8, 13, 21];

export interface StoryPointsParseResult {
  ok: boolean;
  /** Parsed value when ok; null means unestimated. */
  value: number | null;
  /** Message to show when not ok. */
  error: string | null;
}

/**
 * Parses user input for story points. Blank input means "unestimated" (null).
 * Rejects decimals, 0, negatives and values over 100, matching the API rule.
 */
export function parseStoryPoints(input: string): StoryPointsParseResult {
  const trimmed = input.trim();
  if (trimmed === "") return { ok: true, value: null, error: null };
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, value: null, error: "Story points must be a whole number." };
  }
  const value = Number(trimmed);
  if (value < STORY_POINTS_MIN || value > STORY_POINTS_MAX) {
    return { ok: false, value: null, error: `Story points must be between ${STORY_POINTS_MIN} and ${STORY_POINTS_MAX}.` };
  }
  return { ok: true, value, error: null };
}

export function formatStoryPoints(value: number | null | undefined): string {
  return value == null ? "—" : String(value);
}

export interface SprintPointsSummary {
  /** Sum of points across every task in the sprint (unestimated tasks count as 0). */
  total: number;
  /** Sum of points for tasks in the Done column. */
  completed: number;
  /** Whole-number percentage, rounded down so the bar only reads 100% when everything is done. */
  percent: number;
  /** Number of tasks with no estimate; they are not part of either total. */
  unestimatedCount: number;
}

/**
 * Derives sprint capacity from the current board state. Because it is computed from the board
 * on every render, reopening a Done task or changing an estimate updates the totals immediately.
 */
export function summarizeSprintPoints(
  board: Pick<SprintBoardDto, "toDo" | "inProgress" | "done">
): SprintPointsSummary {
  const sum = (tasks: SprintBoardDto["toDo"]) => tasks.reduce((acc, t) => acc + (t.storyPoints ?? 0), 0);
  const all = [...board.toDo, ...board.inProgress, ...board.done];

  const total = sum(all);
  const completed = sum(board.done);
  const percent = total === 0 ? 0 : Math.floor((completed / total) * 100);
  const unestimatedCount = all.filter((t) => t.storyPoints == null).length;

  return { total, completed, percent, unestimatedCount };
}

import { describe, expect, it } from "vitest";
import { formatStoryPoints, parseStoryPoints, summarizeSprintPoints } from "@/lib/storyPoints";
import type { BoardTaskDto } from "@/lib/api";

describe("parseStoryPoints", () => {
  it("treats blank input as unestimated", () => {
    expect(parseStoryPoints("")).toEqual({ ok: true, value: null, error: null });
    expect(parseStoryPoints("   ")).toEqual({ ok: true, value: null, error: null });
  });

  it.each([
    ["1", 1],
    ["8", 8],
    [" 13 ", 13],
    ["100", 100],
  ])("accepts %j", (input, expected) => {
    expect(parseStoryPoints(input)).toEqual({ ok: true, value: expected, error: null });
  });

  it.each(["0", "101", "-1", "2.5", "1e2", "abc", "5pts"])("rejects %j", (input) => {
    const result = parseStoryPoints(input);
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe("formatStoryPoints", () => {
  it("shows a dash for unestimated tasks", () => {
    expect(formatStoryPoints(null)).toBe("—");
    expect(formatStoryPoints(undefined)).toBe("—");
  });

  it("shows the number otherwise", () => {
    expect(formatStoryPoints(5)).toBe("5");
  });
});

describe("summarizeSprintPoints", () => {
  const task = (id: string, storyPoints: number | null): BoardTaskDto => ({
    id,
    title: id,
    storyPoints,
    assigneeId: null,
    assigneeName: null,
  });

  it("sums all tasks for total and Done tasks for completed", () => {
    const summary = summarizeSprintPoints({
      toDo: [task("a", 8), task("b", 6)],
      inProgress: [task("c", 5)],
      done: [task("d", 13), task("e", 5)],
    });
    expect(summary).toEqual({ total: 37, completed: 18, percent: 48, unestimatedCount: 0 });
  });

  it("matches the example display of 18/32 (56%)", () => {
    const summary = summarizeSprintPoints({
      toDo: [task("a", 14)],
      inProgress: [],
      done: [task("b", 18)],
    });
    expect(summary.percent).toBe(56);
  });

  it("treats unestimated tasks as 0 and counts them", () => {
    const summary = summarizeSprintPoints({
      toDo: [task("a", null)],
      inProgress: [task("b", 3)],
      done: [task("c", null)],
    });
    expect(summary).toEqual({ total: 3, completed: 0, percent: 0, unestimatedCount: 2 });
  });

  it("returns 0% for an empty or fully unestimated sprint", () => {
    expect(summarizeSprintPoints({ toDo: [], inProgress: [], done: [] }).percent).toBe(0);
  });

  it("decrements completed points when a Done task is reopened", () => {
    const before = summarizeSprintPoints({ toDo: [], inProgress: [task("a", 5)], done: [task("b", 8)] });
    const after = summarizeSprintPoints({ toDo: [task("b", 8)], inProgress: [task("a", 5)], done: [] });
    expect(before.completed).toBe(8);
    expect(after.completed).toBe(0);
    expect(after.total).toBe(before.total);
  });

  it("only reports 100% when every point is done", () => {
    expect(summarizeSprintPoints({ toDo: [task("a", 1)], inProgress: [], done: [task("b", 99)] }).percent).toBe(99);
    expect(summarizeSprintPoints({ toDo: [], inProgress: [], done: [task("b", 99)] }).percent).toBe(100);
  });
});

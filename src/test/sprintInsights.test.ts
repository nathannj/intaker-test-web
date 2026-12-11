import { describe, expect, it } from "vitest";
import {
  describeHealth,
  describeTrend,
  filterSprints,
  formatChange,
  formatPercent,
  paginate,
  sprintDurationDays,
  sprintsInRange,
  suggestCapacity,
} from "@/lib/sprintInsights";
import type { CapacityBaselineDto } from "@/lib/api";

describe("sprintDurationDays", () => {
  it("counts both the start and end day, like the API", () => {
    expect(sprintDurationDays("2026-05-04", "2026-05-17")).toBe(14);
    expect(sprintDurationDays("2026-05-04", "2026-05-04")).toBe(1);
  });

  it("accepts full ISO timestamps from the API", () => {
    expect(sprintDurationDays("2026-02-16T15:39:44Z", "2026-03-16T15:39:44Z")).toBe(29);
  });

  it("is safe across a daylight-saving change", () => {
    expect(sprintDurationDays("2026-03-23", "2026-04-05")).toBe(14);
  });

  it("returns null for missing or reversed dates", () => {
    expect(sprintDurationDays("", "2026-05-04")).toBeNull();
    expect(sprintDurationDays("2026-05-10", "2026-05-04")).toBeNull();
  });
});

describe("suggestCapacity", () => {
  const baseline: CapacityBaselineDto = {
    medianPointsPerDay: 1.64,
    minPointsPerDay: 1.29,
    maxPointsPerDay: 1.95,
    sprintsConsidered: 5,
  };

  it("scales the per-day baseline to the sprint length", () => {
    expect(suggestCapacity(baseline, 14)).toEqual({ suggested: 23, min: 18, max: 27 });
    expect(suggestCapacity(baseline, 7)).toEqual({ suggested: 11, min: 9, max: 14 });
  });

  it("returns null without a baseline or dates", () => {
    expect(suggestCapacity(null, 14)).toBeNull();
    expect(suggestCapacity(baseline, null)).toBeNull();
  });
});

describe("describeHealth", () => {
  it("words a healthy sprint by phase", () => {
    expect(describeHealth("Healthy", "Closed").label).toBe("Delivered");
    expect(describeHealth("Healthy", "Active").label).toBe("On track");
    expect(describeHealth("Healthy", "Upcoming").label).toBe("Healthy");
  });

  it("gives problems a warning or bad tone", () => {
    expect(describeHealth("Overcommitted", "Upcoming").tone).toBe("bad");
    expect(describeHealth("AtRisk", "Active").tone).toBe("warn");
    expect(describeHealth("UnderDelivered", "Closed").tone).toBe("warn");
    expect(describeHealth("NotEnoughData", "Upcoming").tone).toBe("neutral");
  });
});

describe("describeTrend", () => {
  it("maps directions to labels", () => {
    expect(describeTrend("Improving")).toEqual({ label: "Improving", tone: "good" });
    expect(describeTrend("NotEnoughData").label).toBe("Not enough history");
  });
});

describe("formatting", () => {
  it("formats ratios as whole percentages", () => {
    expect(formatPercent(0.854)).toBe("85%");
    expect(formatPercent(null)).toBe("—");
  });

  it("signs changes", () => {
    expect(formatChange(0.278)).toBe("+28%");
    expect(formatChange(-0.1)).toBe("−10%");
    expect(formatChange(0)).toBe("0%");
    expect(formatChange(null)).toBe("—");
  });
});

describe("sprintsInRange", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  // 20 closed two-week sprints ending every 14 days up to 2026-11-30, then an active and an upcoming one.
  const closed = Array.from({ length: 20 }, (_, i) => ({
    name: `S${i + 1}`,
    phase: "Closed" as const,
    endDate: new Date(Date.UTC(2026, 10, 30) - (19 - i) * 14 * 86_400_000).toISOString(),
  }));
  const sprints = [
    ...closed,
    { name: "Active", phase: "Active" as const, endDate: "2026-12-14T00:00:00Z" },
    { name: "Next", phase: "Upcoming" as const, endDate: "2026-12-28T00:00:00Z" },
  ];

  it("takes the last N started sprints, never upcoming ones", () => {
    const last6 = sprintsInRange(sprints, "last6", now);
    expect(last6.map((s) => s.name)).toEqual(["S16", "S17", "S18", "S19", "S20", "Active"]);
    expect(sprintsInRange(sprints, "last12", now)).toHaveLength(12);
  });

  it("filters by months using the sprint end date", () => {
    const sixMonths = sprintsInRange(sprints, "6m", now);
    expect(sixMonths.every((s) => Date.parse(s.endDate) >= Date.parse("2026-06-10T12:00:00Z"))).toBe(true);
    expect(sixMonths.at(-1)?.name).toBe("Active");
    expect(sprintsInRange(sprints, "12m", now).length).toBeGreaterThan(sixMonths.length);
  });

  it("returns every started sprint for all time", () => {
    expect(sprintsInRange(sprints, "all", now)).toHaveLength(21);
  });
});

describe("filterSprints", () => {
  const rows = [
    { name: "Sprint Nova 4", health: "Overcommitted" as const },
    { name: "Sprint Nova 7", health: "Healthy" as const },
    { name: "Sprint Titan 1", health: "UnderDelivered" as const },
  ];

  it("searches names case-insensitively", () => {
    expect(filterSprints(rows, " nova ", "all").map((r) => r.name)).toEqual(["Sprint Nova 4", "Sprint Nova 7"]);
  });

  it("filters to sprints needing attention or one health", () => {
    expect(filterSprints(rows, "", "attention")).toHaveLength(2);
    expect(filterSprints(rows, "", "Healthy").map((r) => r.name)).toEqual(["Sprint Nova 7"]);
    expect(filterSprints(rows, "titan", "attention")).toHaveLength(1);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 23 }, (_, i) => i + 1);

  it("slices pages and reports the visible range", () => {
    expect(paginate(items, 3, 10)).toEqual({ items: [21, 22, 23], page: 3, pageCount: 3, from: 21, to: 23, total: 23 });
  });

  it("clamps out-of-range pages, e.g. after a filter shrinks the list", () => {
    expect(paginate(items, 9, 10).page).toBe(3);
    expect(paginate([], 2, 10)).toEqual({ items: [], page: 1, pageCount: 1, from: 0, to: 0, total: 0 });
  });
});

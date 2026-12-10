import { describe, expect, it } from "vitest";
import {
  describeHealth,
  describeTrend,
  formatChange,
  formatPercent,
  sprintDurationDays,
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

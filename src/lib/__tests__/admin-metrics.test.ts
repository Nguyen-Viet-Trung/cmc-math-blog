import { describe, expect, it } from "vitest";
import { normalizeAdminTab } from "../../app/admin/_components/admin-tabs";
import {
  buildEmptyAdminOverviewMetrics,
  computeMoMDelta,
  formatMonthLabelVN,
  normalizeMetricsRange,
  sumMonthlyMetrics,
} from "../admin-metrics-rules";

describe("admin-metrics-rules", () => {
  it("normalizes metrics timeframe strictly to 3, 6, or 12 months", () => {
    expect(normalizeMetricsRange(3)).toBe(3);
    expect(normalizeMetricsRange("3")).toBe(3);
    expect(normalizeMetricsRange("6")).toBe(6);
    expect(normalizeMetricsRange("12")).toBe(12);
    expect(normalizeMetricsRange("24")).toBe(6);
    expect(normalizeMetricsRange("invalid")).toBe(6);
    expect(normalizeMetricsRange(null)).toBe(6);
    expect(normalizeMetricsRange(undefined)).toBe(6);
  });

  it("formats YYYY-MM keys into Vietnamese short and full labels", () => {
    expect(formatMonthLabelVN("2026-12")).toEqual({
      label: "T12/26",
      fullLabel: "Tháng 12/2026",
    });
    expect(formatMonthLabelVN("2026-01")).toEqual({
      label: "T1/26",
      fullLabel: "Tháng 1/2026",
    });
  });

  it("computes MoM delta safely for zero, growth, decline, and flat cases", () => {
    expect(computeMoMDelta(15, 10)).toEqual({
      delta: 5,
      percent: 50,
      direction: "up",
      badgeText: "+50%",
    });
    expect(computeMoMDelta(8, 10)).toEqual({
      delta: -2,
      percent: -20,
      direction: "down",
      badgeText: "-20%",
    });
    expect(computeMoMDelta(5, 5)).toEqual({
      delta: 0,
      percent: 0,
      direction: "flat",
      badgeText: "0%",
    });
    expect(computeMoMDelta(4, 0)).toEqual({
      delta: 4,
      percent: null,
      direction: "up",
      badgeText: "+4 mới",
    });
    expect(computeMoMDelta(0, 0)).toEqual({
      delta: 0,
      percent: 0,
      direction: "flat",
      badgeText: "0%",
    });
    expect(computeMoMDelta(10, null)).toEqual({
      delta: 0,
      percent: null,
      direction: "flat",
      badgeText: "—",
    });
  });

  it("builds gapless empty series and sums totals cleanly", () => {
    const empty = buildEmptyAdminOverviewMetrics(
      6,
      new Date("2026-12-01T12:00:00.000Z")
    );
    expect(empty.series).toHaveLength(6);
    expect(empty.series[0].monthKey).toBe("2026-07");
    expect(empty.series[5].monthKey).toBe("2026-12");
    expect(empty.currentMonth.monthKey).toBe("2026-12");
    expect(empty.previousMonth?.monthKey).toBe("2026-11");

    const custom = empty.series.map((b, idx) => ({
      ...b,
      newThreads: idx + 1,
      researchCount: idx % 2,
      newsCount: idx === 5 ? 2 : 0,
    }));
    const totals = sumMonthlyMetrics(custom);
    expect(totals.newThreads).toBe(21);
    expect(totals.researchCount).toBe(3);
    expect(totals.newsCount).toBe(2);
  });

  it("defaults normalizeAdminTab to overview and preserves explicit tabs", () => {
    expect(normalizeAdminTab(undefined)).toBe("overview");
    expect(normalizeAdminTab("unknown")).toBe("overview");
    expect(normalizeAdminTab("rewards")).toBe("rewards");
    expect(normalizeAdminTab("overview")).toBe("overview");
    expect(normalizeAdminTab("groups")).toBe("groups");
  });
});

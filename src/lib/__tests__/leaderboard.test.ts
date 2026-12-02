import { describe, expect, it } from "vitest";
import {
  arrangePodiumEntries,
  computePointsGapToNext,
  getMonthCountdownVN,
  normalizeLeaderboardPeriod,
} from "../leaderboard-rules";

describe("leaderboard-rules", () => {
  it("normalizes leaderboard period strictly to all or month", () => {
    expect(normalizeLeaderboardPeriod(undefined)).toBe("all");
    expect(normalizeLeaderboardPeriod("")).toBe("all");
    expect(normalizeLeaderboardPeriod("weekly")).toBe("all");
    expect(normalizeLeaderboardPeriod("month")).toBe("month");
  });

  it("arranges podium entries in #2 - #1 - #3 visual order across all sizes", () => {
    expect(arrangePodiumEntries([])).toEqual([]);
    expect(arrangePodiumEntries(["A"])).toEqual([{ rank: 1, entry: "A" }]);
    expect(arrangePodiumEntries(["A", "B"])).toEqual([
      { rank: 2, entry: "B" },
      { rank: 1, entry: "A" },
    ]);
    expect(arrangePodiumEntries(["A", "B", "C", "D"])).toEqual([
      { rank: 2, entry: "B" },
      { rank: 1, entry: "A" },
      { rank: 3, entry: "C" },
    ]);
  });

  it("computes Vietnam timezone month label and remaining countdown accurately", () => {
    // 2026-12-01T17:00:00Z == 2026-12-02T00:00:00+07:00 => 30 days left in Dec 2026
    const info = getMonthCountdownVN(new Date("2026-12-01T17:00:00.000Z"));
    expect(info.monthLabel).toBe("Tháng 12/2026");
    expect(info.daysLeft).toBe(30);
    expect(info.hoursLeft).toBe(0);
    expect(info.countdownText).toBe("Còn 30 ngày 0 giờ");

    // 2026-12-31T16:30:00Z == 2026-12-31T23:30:00+07:00 => 0 days 0 hours left
    const lastHalfHour = getMonthCountdownVN(
      new Date("2026-12-31T16:30:00.000Z")
    );
    expect(lastHalfHour.monthLabel).toBe("Tháng 12/2026");
    expect(lastHalfHour.countdownText).toBe("Sắp chốt bảng tháng");
  });

  it("computes points gap to next rank safely", () => {
    expect(computePointsGapToNext(50, 80)).toBe(30);
    expect(computePointsGapToNext(80, 80)).toBe(0);
    expect(computePointsGapToNext(90, 80)).toBe(0);
    expect(computePointsGapToNext(50, null)).toBeNull();
  });
});

export type LeaderboardPeriod = "all" | "month";

export function normalizeLeaderboardPeriod(
  raw?: string | null
): LeaderboardPeriod {
  return raw === "month" ? "month" : "all";
}

export interface ViewerRankSummary {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  rank: number | null;
  totalRankedUsers: number;
  points: number;
  solvedCount: number;
  pointsToNextRank: number | null;
}

export interface MonthCountdownInfo {
  monthKey: string;
  monthLabel: string;
  daysLeft: number;
  hoursLeft: number;
  countdownText: string;
}

/**
 * Tính nhãn tháng hiện tại và thời gian còn lại tới cuối tháng theo múi giờ Việt Nam (UTC+7).
 * Chạy trên Server Component với mốc `now` truyền vào để tránh hydration mismatch.
 */
export function getMonthCountdownVN(now: Date = new Date()): MonthCountdownInfo {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(now.getTime() + vnOffsetMs);
  const year = vnNow.getUTCFullYear();
  const monthIndex = vnNow.getUTCMonth(); // 0..11
  const nextMonthStartUtcMs =
    Date.UTC(year, monthIndex + 1, 1, 0, 0, 0) - vnOffsetMs;
  const diffMs = Math.max(0, nextMonthStartUtcMs - now.getTime());

  const totalHours = Math.floor(diffMs / (60 * 60 * 1000));
  const daysLeft = Math.floor(totalHours / 24);
  const hoursLeft = totalHours % 24;

  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const monthLabel = `Tháng ${monthIndex + 1}/${year}`;
  const countdownText =
    daysLeft > 0
      ? `Còn ${daysLeft} ngày ${hoursLeft} giờ`
      : hoursLeft > 0
        ? `Còn ${hoursLeft} giờ`
        : "Sắp chốt bảng tháng";

  return {
    monthKey,
    monthLabel,
    daysLeft,
    hoursLeft,
    countdownText,
  };
}

export interface PodiumSlot<T> {
  rank: 1 | 2 | 3;
  entry: T;
}

/**
 * Sắp xếp Top 3 theo bố cục bục vinh quang trực quan: #2 (trái) · #1 (giữa) · #3 (phải).
 * Khi có ít hơn 3 người vẫn giữ đúng thứ tự hợp lý.
 */
export function arrangePodiumEntries<T>(
  topThree: readonly T[]
): PodiumSlot<T>[] {
  if (topThree.length === 0) return [];
  if (topThree.length === 1) {
    return [{ rank: 1, entry: topThree[0] }];
  }
  if (topThree.length === 2) {
    return [
      { rank: 2, entry: topThree[1] },
      { rank: 1, entry: topThree[0] },
    ];
  }
  return [
    { rank: 2, entry: topThree[1] },
    { rank: 1, entry: topThree[0] },
    { rank: 3, entry: topThree[2] },
  ];
}

export function computePointsGapToNext(
  viewerPoints: number,
  nextRankPoints: number | null | undefined
): number | null {
  if (nextRankPoints === null || nextRankPoints === undefined) return null;
  return Math.max(0, nextRankPoints - viewerPoints);
}

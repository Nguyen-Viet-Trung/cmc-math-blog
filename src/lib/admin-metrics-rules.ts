export type AdminMetricsRange = 3 | 6 | 12;

export const VALID_METRICS_RANGES: readonly AdminMetricsRange[] = [3, 6, 12];

export function normalizeMetricsRange(
  raw: string | number | null | undefined
): AdminMetricsRange {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (num === 3 || num === 6 || num === 12) {
    return num;
  }
  return 6;
}

export interface MonthlyMetricBucket {
  monthKey: string;
  label: string;
  fullLabel: string;
  newUsers: number;
  newThreads: number;
  newReplies: number;
  solvedThreads: number;
  acceptedReplies: number;
  researchCount: number;
  newsCount: number;
  awardsGranted: number;
  redemptionsCount: number;
}

export interface AdminMetricsTotals {
  newUsers: number;
  newThreads: number;
  newReplies: number;
  solvedThreads: number;
  acceptedReplies: number;
  researchCount: number;
  newsCount: number;
  awardsGranted: number;
  redemptionsCount: number;
}

export interface AdminAllTimeContentSummary {
  totalQuestions: number;
  totalChallenges: number;
  totalResearch: number;
  totalNews: number;
  totalSolvedQuestions: number;
  solvedRatePercent: number;
  totalAcceptedReplies: number;
  totalAwardsGranted: number;
}

export interface AdminOverviewMetrics {
  months: AdminMetricsRange;
  generatedAt: string;
  currentMonth: MonthlyMetricBucket;
  previousMonth: MonthlyMetricBucket | null;
  totalsInRange: AdminMetricsTotals;
  allTimeContent: AdminAllTimeContentSummary;
  series: MonthlyMetricBucket[];
}

export interface MoMDelta {
  delta: number;
  percent: number | null;
  direction: "up" | "down" | "flat";
  badgeText: string;
}

export function formatMonthLabelVN(monthKey: string): {
  label: string;
  fullLabel: string;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) {
    return { label: monthKey, fullLabel: monthKey };
  }
  const year = match[1];
  const monthNum = Number(match[2]);
  return {
    label: `T${monthNum}/${year.slice(2)}`,
    fullLabel: `Tháng ${monthNum}/${year}`,
  };
}

export function computeMoMDelta(
  current: number,
  previous: number | null | undefined
): MoMDelta {
  if (previous === null || previous === undefined) {
    return { delta: 0, percent: null, direction: "flat", badgeText: "—" };
  }
  const delta = current - previous;
  if (delta === 0) {
    return { delta: 0, percent: 0, direction: "flat", badgeText: "0%" };
  }
  if (previous === 0) {
    return {
      delta,
      percent: null,
      direction: delta > 0 ? "up" : "down",
      badgeText: delta > 0 ? `+${delta} mới` : `${delta}`,
    };
  }
  const rawPercent = Math.round((delta / previous) * 100);
  const clampedPercent = Math.max(-999, Math.min(999, rawPercent));
  const sign = clampedPercent > 0 ? "+" : "";
  return {
    delta,
    percent: clampedPercent,
    direction: delta > 0 ? "up" : "down",
    badgeText: `${sign}${clampedPercent}%`,
  };
}

export function sumMonthlyMetrics(
  series: readonly MonthlyMetricBucket[]
): AdminMetricsTotals {
  return series.reduce<AdminMetricsTotals>(
    (acc, item) => ({
      newUsers: acc.newUsers + item.newUsers,
      newThreads: acc.newThreads + item.newThreads,
      newReplies: acc.newReplies + item.newReplies,
      solvedThreads: acc.solvedThreads + item.solvedThreads,
      acceptedReplies: acc.acceptedReplies + item.acceptedReplies,
      researchCount: acc.researchCount + item.researchCount,
      newsCount: acc.newsCount + item.newsCount,
      awardsGranted: acc.awardsGranted + item.awardsGranted,
      redemptionsCount: acc.redemptionsCount + item.redemptionsCount,
    }),
    {
      newUsers: 0,
      newThreads: 0,
      newReplies: 0,
      solvedThreads: 0,
      acceptedReplies: 0,
      researchCount: 0,
      newsCount: 0,
      awardsGranted: 0,
      redemptionsCount: 0,
    }
  );
}

export function buildEmptyAdminOverviewMetrics(
  months: AdminMetricsRange = 6,
  now: Date = new Date()
): AdminOverviewMetrics {
  const vnNow = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).format(now);
  const [yearStr, monthStr] = vnNow.split("-");
  const baseYear = Number(yearStr) || now.getUTCFullYear();
  const baseMonth = Number(monthStr) || now.getUTCMonth() + 1;

  const series: MonthlyMetricBucket[] = [];
  for (let offset = months - 1; offset >= 0; offset--) {
    const d = new Date(Date.UTC(baseYear, baseMonth - 1 - offset, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const monthKey = `${y}-${m}`;
    const { label, fullLabel } = formatMonthLabelVN(monthKey);
    series.push({
      monthKey,
      label,
      fullLabel,
      newUsers: 0,
      newThreads: 0,
      newReplies: 0,
      solvedThreads: 0,
      acceptedReplies: 0,
      researchCount: 0,
      newsCount: 0,
      awardsGranted: 0,
      redemptionsCount: 0,
    });
  }

  return {
    months,
    generatedAt: now.toISOString(),
    currentMonth: series[series.length - 1],
    previousMonth: series.length >= 2 ? series[series.length - 2] : null,
    totalsInRange: sumMonthlyMetrics(series),
    allTimeContent: {
      totalQuestions: 0,
      totalChallenges: 0,
      totalResearch: 0,
      totalNews: 0,
      totalSolvedQuestions: 0,
      solvedRatePercent: 0,
      totalAcceptedReplies: 0,
      totalAwardsGranted: 0,
    },
    series,
  };
}

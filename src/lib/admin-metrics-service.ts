import { unstable_cache } from "next/cache";
import {
  buildEmptyAdminOverviewMetrics,
  formatMonthLabelVN,
  normalizeMetricsRange,
  sumMonthlyMetrics,
  type AdminAllTimeContentSummary,
  type AdminMetricsRange,
  type AdminOverviewMetrics,
  type MonthlyMetricBucket,
} from "./admin-metrics-rules";
import { CACHE_TAGS } from "./cache-tags";
import { getSql } from "./db";
import { isDatabaseConfigured } from "./env";

async function fetchAdminOverviewMetricsFromDb(
  months: AdminMetricsRange
): Promise<AdminOverviewMetrics> {
  const sql = getSql();
  const offsetMonths = months - 1;

  // Một câu SQL CTE duy nhất gom toàn bộ chuỗi thời gian theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
  // + tổng hợp phân bố nội dung toàn diễn đàn → không gây N+1 hay bão hòa connection pool.
  const rows = await sql`
    WITH bounds AS (
      SELECT
        date_trunc('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS current_month_local,
        date_trunc('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') - make_interval(months => ${offsetMonths}) AS start_month_local
    ),
    month_series AS (
      SELECT gs AS month_local
      FROM bounds,
      LATERAL generate_series(bounds.start_month_local, bounds.current_month_local, interval '1 month') AS gs
    ),
    users_by_month AS (
      SELECT
        date_trunc('month', p.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS new_users
      FROM public.profiles p, bounds
      WHERE p.created_at >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    threads_by_month AS (
      SELECT
        date_trunc('month', t.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS new_threads,
        COUNT(*) FILTER (WHERE t.thread_type = 'research')::int AS research_count,
        COUNT(*) FILTER (WHERE t.thread_type = 'news')::int AS news_count
      FROM public.threads t, bounds
      WHERE t.created_at >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    solved_by_month AS (
      SELECT
        date_trunc('month', COALESCE(acc.created_at, t.updated_at) AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS solved_threads
      FROM public.threads t
      LEFT JOIN public.replies acc ON acc.id = t.accepted_reply_id
      CROSS JOIN bounds
      WHERE t.status = 'solved'
        AND t.thread_type = 'question'
        AND COALESCE(acc.created_at, t.updated_at) >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    replies_by_month AS (
      SELECT
        date_trunc('month', r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS new_replies,
        COUNT(*) FILTER (WHERE r.is_accepted = TRUE)::int AS accepted_replies
      FROM public.replies r, bounds
      WHERE r.created_at >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    awards_by_month AS (
      SELECT
        date_trunc('month', uca.awarded_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS awards_granted
      FROM public.user_campaign_awards uca, bounds
      WHERE uca.awarded_at >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    redemptions_by_month AS (
      SELECT
        date_trunc('month', red.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_local,
        COUNT(*)::int AS redemptions_count
      FROM public.redemptions red, bounds
      WHERE red.created_at >= (bounds.start_month_local AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY 1
    ),
    all_time AS (
      SELECT
        COUNT(*) FILTER (WHERE thread_type = 'question')::int AS total_questions,
        COUNT(*) FILTER (WHERE thread_type = 'challenge')::int AS total_challenges,
        COUNT(*) FILTER (WHERE thread_type = 'research')::int AS total_research,
        COUNT(*) FILTER (WHERE thread_type = 'news')::int AS total_news,
        COUNT(*) FILTER (WHERE thread_type = 'question' AND status = 'solved')::int AS total_solved_questions,
        (SELECT COUNT(*)::int FROM public.replies WHERE is_accepted = TRUE) AS total_accepted_replies,
        (SELECT COUNT(*)::int FROM public.user_campaign_awards) AS total_awards_granted
      FROM public.threads
    )
    SELECT
      to_char(ms.month_local, 'YYYY-MM') AS month_key,
      COALESCE(u.new_users, 0)::int AS new_users,
      COALESCE(t.new_threads, 0)::int AS new_threads,
      COALESCE(sv.solved_threads, 0)::int AS solved_threads,
      COALESCE(t.research_count, 0)::int AS research_count,
      COALESCE(t.news_count, 0)::int AS news_count,
      COALESCE(rp.new_replies, 0)::int AS new_replies,
      COALESCE(rp.accepted_replies, 0)::int AS accepted_replies,
      COALESCE(aw.awards_granted, 0)::int AS awards_granted,
      COALESCE(rd.redemptions_count, 0)::int AS redemptions_count,
      at.total_questions,
      at.total_challenges,
      at.total_research,
      at.total_news,
      at.total_solved_questions,
      at.total_accepted_replies,
      at.total_awards_granted
    FROM month_series ms
    LEFT JOIN users_by_month u ON u.month_local = ms.month_local
    LEFT JOIN threads_by_month t ON t.month_local = ms.month_local
    LEFT JOIN solved_by_month sv ON sv.month_local = ms.month_local
    LEFT JOIN replies_by_month rp ON rp.month_local = ms.month_local
    LEFT JOIN awards_by_month aw ON aw.month_local = ms.month_local
    LEFT JOIN redemptions_by_month rd ON rd.month_local = ms.month_local
    CROSS JOIN all_time at
    ORDER BY ms.month_local ASC
  `;

  if (rows.length === 0) {
    return buildEmptyAdminOverviewMetrics(months);
  }

  const series: MonthlyMetricBucket[] = rows.map((row) => {
    const monthKey = String(row.month_key ?? "");
    const { label, fullLabel } = formatMonthLabelVN(monthKey);
    return {
      monthKey,
      label,
      fullLabel,
      newUsers: Number(row.new_users ?? 0),
      newThreads: Number(row.new_threads ?? 0),
      newReplies: Number(row.new_replies ?? 0),
      solvedThreads: Number(row.solved_threads ?? 0),
      acceptedReplies: Number(row.accepted_replies ?? 0),
      researchCount: Number(row.research_count ?? 0),
      newsCount: Number(row.news_count ?? 0),
      awardsGranted: Number(row.awards_granted ?? 0),
      redemptionsCount: Number(row.redemptions_count ?? 0),
    };
  });

  const first = rows[0];
  const totalQuestions = Number(first.total_questions ?? 0);
  const totalSolvedQuestions = Number(first.total_solved_questions ?? 0);
  const solvedRatePercent =
    totalQuestions > 0
      ? Math.round((totalSolvedQuestions / totalQuestions) * 100)
      : 0;

  const allTimeContent: AdminAllTimeContentSummary = {
    totalQuestions,
    totalChallenges: Number(first.total_challenges ?? 0),
    totalResearch: Number(first.total_research ?? 0),
    totalNews: Number(first.total_news ?? 0),
    totalSolvedQuestions,
    solvedRatePercent,
    totalAcceptedReplies: Number(first.total_accepted_replies ?? 0),
    totalAwardsGranted: Number(first.total_awards_granted ?? 0),
  };

  return {
    months,
    generatedAt: new Date().toISOString(),
    currentMonth: series[series.length - 1],
    previousMonth: series.length >= 2 ? series[series.length - 2] : null,
    totalsInRange: sumMonthlyMetrics(series),
    allTimeContent,
    series,
  };
}

// Khóa cache bị chặn cứng chỉ 3 giá trị (3 | 6 | 12), tránh unbounded cardinality.
const getCachedAdminOverviewMetrics = unstable_cache(
  async (months: AdminMetricsRange): Promise<AdminOverviewMetrics> =>
    fetchAdminOverviewMetricsFromDb(months),
  ["admin-overview-metrics"],
  {
    revalidate: 300,
    tags: [
      CACHE_TAGS.threads,
      CACHE_TAGS.rewards,
      CACHE_TAGS.campaigns,
      CACHE_TAGS.leaderboard,
    ],
  }
);

export async function getAdminOverviewMetrics(
  rawMonths?: string | number | null
): Promise<AdminOverviewMetrics> {
  const months = normalizeMetricsRange(rawMonths);
  if (!isDatabaseConfigured()) {
    return buildEmptyAdminOverviewMetrics(months);
  }
  return getCachedAdminOverviewMetrics(months);
}

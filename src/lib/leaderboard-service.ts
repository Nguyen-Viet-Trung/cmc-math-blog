import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "./cache-tags";
import { getSql } from "./db";
import { isDatabaseConfigured } from "./env";
import {
  computePointsGapToNext,
  getMonthCountdownVN,
  type LeaderboardPeriod,
  type ViewerRankSummary,
} from "./leaderboard-rules";
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from "./pagination";
import type { PublicLeaderboardEntry } from "./types";

const MAX_SAFE_LEADERBOARD_PAGE = 500;
const CACHEABLE_PAGE_SIZES = new Set([1, 10, 20, 30, 50]);

function mapLeaderboardRow(r: Record<string, unknown>): PublicLeaderboardEntry {
  return {
    id: String(r.id),
    displayName: String(r.display_name),
    nickname: String(r.nickname ?? ""),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
    bio: String(r.bio ?? ""),
    gradeLevel: String(r.grade_level ?? "THPT"),
    role: r.role === "admin" ? "admin" : "student",
    totalEarnedPoints: Number(r.total_earned_points ?? 0),
    solvedCount: Number(r.solved_count ?? 0),
  };
}

async function fetchMonthlyLeaderboardFromDb(
  page: number,
  pageSize: number
): Promise<PaginatedResult<PublicLeaderboardEntry>> {
  const safePage = Math.min(Math.max(1, page), MAX_SAFE_LEADERBOARD_PAGE);
  const offset = (safePage - 1) * pageSize;
  const sql = getSql();

  const fetchRows = (off: number) => sql`
    WITH month_bounds AS (
      SELECT (date_trunc('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_start
    ),
    monthly_points AS (
      SELECT
        pt.user_id,
        GREATEST(
          0,
          COALESCE(
            SUM(
              CASE
                WHEN pt.type IN ('accepted_answer', 'challenge_reward', 'campaign_award') AND pt.amount > 0 THEN pt.amount
                WHEN pt.type = 'admin_grant' AND pt.amount > 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                WHEN pt.type = 'admin_deduct' AND pt.amount < 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                ELSE 0
              END
            ),
            0
          )
        )::int AS earned_points
      FROM public.point_transactions pt, month_bounds mb
      WHERE pt.created_at >= mb.month_start
      GROUP BY pt.user_id
    ),
    monthly_solved AS (
      SELECT
        r.author_id AS user_id,
        COUNT(*)::int AS solved_count
      FROM public.replies r, month_bounds mb
      WHERE r.is_accepted = TRUE
        AND r.created_at >= mb.month_start
      GROUP BY r.author_id
    ),
    ranked AS (
      SELECT
        p.id,
        p.display_name,
        p.nickname,
        p.avatar_url,
        p.bio,
        p.grade_level,
        p.role,
        COALESCE(mp.earned_points, 0)::int AS total_earned_points,
        COALESCE(ms.solved_count, 0)::int AS solved_count,
        p.created_at
      FROM public.profiles p
      LEFT JOIN monthly_points mp ON mp.user_id = p.id
      LEFT JOIN monthly_solved ms ON ms.user_id = p.id
      WHERE p.is_banned = FALSE
        AND (COALESCE(mp.earned_points, 0) > 0 OR COALESCE(ms.solved_count, 0) > 0)
    )
    SELECT
      id,
      display_name,
      nickname,
      avatar_url,
      bio,
      grade_level,
      role,
      total_earned_points,
      solved_count,
      COUNT(*) OVER()::int AS total_count
    FROM ranked
    ORDER BY total_earned_points DESC, solved_count DESC, created_at ASC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = safePage;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && safePage > 1) {
    const countRows = await sql`
      WITH month_bounds AS (
        SELECT (date_trunc('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_start
      ),
      monthly_points AS (
        SELECT
          pt.user_id,
          GREATEST(
            0,
            COALESCE(
              SUM(
                CASE
                  WHEN pt.type IN ('accepted_answer', 'challenge_reward', 'campaign_award') AND pt.amount > 0 THEN pt.amount
                  WHEN pt.type = 'admin_grant' AND pt.amount > 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                  WHEN pt.type = 'admin_deduct' AND pt.amount < 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                  ELSE 0
                END
              ),
              0
            )
          )::int AS earned_points
        FROM public.point_transactions pt, month_bounds mb
        WHERE pt.created_at >= mb.month_start
        GROUP BY pt.user_id
      ),
      monthly_solved AS (
        SELECT r.author_id AS user_id, COUNT(*)::int AS solved_count
        FROM public.replies r, month_bounds mb
        WHERE r.is_accepted = TRUE AND r.created_at >= mb.month_start
        GROUP BY r.author_id
      )
      SELECT COUNT(*)::int AS total_count
      FROM public.profiles p
      LEFT JOIN monthly_points mp ON mp.user_id = p.id
      LEFT JOIN monthly_solved ms ON ms.user_id = p.id
      WHERE p.is_banned = FALSE
        AND (COALESCE(mp.earned_points, 0) > 0 OR COALESCE(ms.solved_count, 0) > 0)
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  return buildPaginatedResult(
    rows.map(mapLeaderboardRow),
    totalCount,
    effectivePage,
    pageSize
  );
}

/**
 * Cache có giới hạn khóa chặt (monthKey VN YYYY-MM + page 1..20 + pageSize chuẩn)
 * tránh unbounded cache cardinality và tránh trả dữ liệu tháng cũ lúc giao thừa đầu tháng.
 */
const getCachedMonthlyLeaderboardPaginated = unstable_cache(
  async (
    _monthKey: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<PublicLeaderboardEntry>> =>
    fetchMonthlyLeaderboardFromDb(page, pageSize),
  ["forum-leaderboard-monthly-public"],
  { revalidate: 120, tags: [CACHE_TAGS.leaderboard] }
);

export async function getMonthlyLeaderboardPaginated(
  pageRaw = 1,
  pageSizeRaw = 20
): Promise<PaginatedResult<PublicLeaderboardEntry>> {
  const normalized = normalizePagination(pageRaw, pageSizeRaw, 20, 50);
  const safePage = Math.min(normalized.page, MAX_SAFE_LEADERBOARD_PAGE);
  const pageSize = normalized.pageSize;

  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, safePage, pageSize);
  }

  if (safePage <= 20 && CACHEABLE_PAGE_SIZES.has(pageSize)) {
    const { monthKey } = getMonthCountdownVN();
    return getCachedMonthlyLeaderboardPaginated(monthKey, safePage, pageSize);
  }
  return fetchMonthlyLeaderboardFromDb(safePage, pageSize);
}

/**
 * Tính chính xác thứ hạng cá nhân ("MY RANK") của người xem hiện tại ở kỳ `all` hoặc `month`,
 * kèm khoảng cách điểm tới người xếp ngay phía trên — 1 câu CTE duy nhất, 0 đổi DB.
 */
export async function getViewerLeaderboardRank(
  viewerId: string,
  period: LeaderboardPeriod
): Promise<ViewerRankSummary | null> {
  if (!isDatabaseConfigured() || !viewerId) return null;
  const sql = getSql();

  const rows =
    period === "month"
      ? await sql`
          WITH month_bounds AS (
            SELECT (date_trunc('month', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS month_start
          ),
          monthly_points AS (
            SELECT
              pt.user_id,
              GREATEST(
                0,
                COALESCE(
                  SUM(
                    CASE
                      WHEN pt.type IN ('accepted_answer', 'challenge_reward', 'campaign_award') AND pt.amount > 0 THEN pt.amount
                      WHEN pt.type = 'admin_grant' AND pt.amount > 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                      WHEN pt.type = 'admin_deduct' AND pt.amount < 0 AND pt.reason NOT LIKE '%[Chỉ Điểm khả dụng (đổi quà)]%' THEN pt.amount
                      ELSE 0
                    END
                  ),
                  0
                )
              )::int AS earned_points
            FROM public.point_transactions pt, month_bounds mb
            WHERE pt.created_at >= mb.month_start
            GROUP BY pt.user_id
          ),
          monthly_solved AS (
            SELECT r.author_id AS user_id, COUNT(*)::int AS solved_count
            FROM public.replies r, month_bounds mb
            WHERE r.is_accepted = TRUE AND r.created_at >= mb.month_start
            GROUP BY r.author_id
          ),
          ranked AS (
            SELECT
              p.id,
              COALESCE(mp.earned_points, 0)::int AS points,
              COALESCE(ms.solved_count, 0)::int AS solved_count,
              ROW_NUMBER() OVER (
                ORDER BY COALESCE(mp.earned_points, 0) DESC, COALESCE(ms.solved_count, 0) DESC, p.created_at ASC
              )::int AS rank_pos
            FROM public.profiles p
            LEFT JOIN monthly_points mp ON mp.user_id = p.id
            LEFT JOIN monthly_solved ms ON ms.user_id = p.id
            WHERE p.is_banned = FALSE
              AND (COALESCE(mp.earned_points, 0) > 0 OR COALESCE(ms.solved_count, 0) > 0)
          ),
          viewer_profile AS (
            SELECT id, display_name, avatar_url
            FROM public.profiles
            WHERE id = ${viewerId} AND is_banned = FALSE
            LIMIT 1
          ),
          viewer_rank AS (
            SELECT rank_pos, points, solved_count
            FROM ranked
            WHERE id = ${viewerId}
          ),
          next_ahead AS (
            SELECT r.points AS next_points
            FROM ranked r, viewer_rank vr
            WHERE r.rank_pos = vr.rank_pos - 1
            LIMIT 1
          ),
          totals AS (
            SELECT COUNT(*)::int AS total_ranked FROM ranked
          )
          SELECT
            vp.id AS user_id,
            vp.display_name,
            vp.avatar_url,
            vr.rank_pos,
            COALESCE(vr.points, 0)::int AS points,
            COALESCE(vr.solved_count, 0)::int AS solved_count,
            t.total_ranked,
            na.next_points
          FROM viewer_profile vp
          CROSS JOIN totals t
          LEFT JOIN viewer_rank vr ON TRUE
          LEFT JOIN next_ahead na ON TRUE
        `
      : await sql`
          WITH viewer_profile AS (
            SELECT id, display_name, avatar_url, total_earned_points, solved_count, created_at
            FROM public.profiles
            WHERE id = ${viewerId} AND is_banned = FALSE
            LIMIT 1
          ),
          totals AS (
            SELECT COUNT(*)::int AS total_ranked
            FROM public.profiles
            WHERE is_banned = FALSE
              AND (total_earned_points > 0 OR solved_count > 0)
          ),
          higher_count AS (
            SELECT COUNT(*)::int AS ahead_count
            FROM public.profiles p, viewer_profile vp
            WHERE p.is_banned = FALSE
              AND (p.total_earned_points > 0 OR p.solved_count > 0)
              AND (vp.total_earned_points > 0 OR vp.solved_count > 0)
              AND (
                p.total_earned_points > vp.total_earned_points
                OR (p.total_earned_points = vp.total_earned_points AND p.solved_count > vp.solved_count)
                OR (p.total_earned_points = vp.total_earned_points AND p.solved_count = vp.solved_count AND p.created_at < vp.created_at)
              )
          ),
          next_ahead AS (
            SELECT p.total_earned_points AS next_points
            FROM public.profiles p, viewer_profile vp
            WHERE p.is_banned = FALSE
              AND (p.total_earned_points > 0 OR p.solved_count > 0)
              AND (vp.total_earned_points > 0 OR vp.solved_count > 0)
              AND (
                p.total_earned_points > vp.total_earned_points
                OR (p.total_earned_points = vp.total_earned_points AND p.solved_count > vp.solved_count)
                OR (p.total_earned_points = vp.total_earned_points AND p.solved_count = vp.solved_count AND p.created_at < vp.created_at)
              )
            ORDER BY p.total_earned_points ASC, p.solved_count ASC, p.created_at DESC
            LIMIT 1
          )
          SELECT
            vp.id AS user_id,
            vp.display_name,
            vp.avatar_url,
            CASE
              WHEN vp.total_earned_points > 0 OR vp.solved_count > 0 THEN hc.ahead_count + 1
              ELSE NULL
            END AS rank_pos,
            vp.total_earned_points::int AS points,
            vp.solved_count::int AS solved_count,
            t.total_ranked,
            na.next_points
          FROM viewer_profile vp
          CROSS JOIN totals t
          CROSS JOIN higher_count hc
          LEFT JOIN next_ahead na ON TRUE
        `;

  const row = rows[0];
  if (!row) return null;

  const points = Number(row.points ?? 0);
  const nextPoints =
    row.next_points !== null && row.next_points !== undefined
      ? Number(row.next_points)
      : null;

  return {
    userId: String(row.user_id),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    rank:
      row.rank_pos !== null && row.rank_pos !== undefined
        ? Number(row.rank_pos)
        : null,
    totalRankedUsers: Number(row.total_ranked ?? 0),
    points,
    solvedCount: Number(row.solved_count ?? 0),
    pointsToNextRank: computePointsGapToNext(points, nextPoints),
  };
}

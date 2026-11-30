import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "./cache-tags";
import { getSql } from "./db";
import { isDatabaseConfigured } from "./env";
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from "./pagination";
import { normalizeThreadType } from "./rules";
import type {
  AdminThreadManageItem,
  ContentReportItem,
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus,
  RedemptionItem,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  RewardItem,
  ThreadType,
  UserProfile,
} from "./types";

export interface AdminDashboardCounts {
  rewardsCount: number;
  redemptionsCount: number;
  pendingRedemptionsCount: number;
  studentsCount: number;
  threadsCount: number;
  repliesCount: number;
  feedbacksCount: number;
  openFeedbacksCount: number;
  reportsCount: number;
  openReportsCount: number;
  collectionsCount: number;
  campaignsCount: number;
  groupsCount: number;
}

const getCachedAdminDashboardCounts = unstable_cache(
  async (): Promise<AdminDashboardCounts> => {
    const sql = getSql();
    const rows = await sql`
      SELECT
        (SELECT COUNT(*)::int FROM public.rewards) AS rewards_count,
        r_stats.redemptions_count,
        r_stats.pending_redemptions_count,
        (SELECT COUNT(*)::int FROM public.profiles) AS students_count,
        (SELECT COUNT(*)::int FROM public.threads) AS threads_count,
        (SELECT COUNT(*)::int FROM public.replies) AS replies_count,
        f_stats.feedbacks_count,
        f_stats.open_feedbacks_count,
        rep_stats.reports_count,
        rep_stats.open_reports_count,
        (SELECT COUNT(*)::int FROM public.collections) AS collections_count,
        (SELECT COUNT(*)::int FROM public.campaigns) AS campaigns_count,
        (SELECT COUNT(*)::int FROM public.study_groups) AS groups_count
      FROM (
        SELECT
          COUNT(*)::int AS redemptions_count,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_redemptions_count
        FROM public.redemptions
      ) r_stats
      CROSS JOIN (
        SELECT
          COUNT(*)::int AS feedbacks_count,
          COUNT(*) FILTER (WHERE status IN ('open', 'in_progress'))::int AS open_feedbacks_count
        FROM public.feedbacks
      ) f_stats
      CROSS JOIN (
        SELECT
          COUNT(*)::int AS reports_count,
          COUNT(*) FILTER (WHERE status = 'open')::int AS open_reports_count
        FROM public.content_reports
      ) rep_stats
    `;
    const r = rows[0] ?? {};
    return {
      rewardsCount: Number(r.rewards_count ?? 0),
      redemptionsCount: Number(r.redemptions_count ?? 0),
      pendingRedemptionsCount: Number(r.pending_redemptions_count ?? 0),
      studentsCount: Number(r.students_count ?? 0),
      threadsCount: Number(r.threads_count ?? 0),
      repliesCount: Number(r.replies_count ?? 0),
      feedbacksCount: Number(r.feedbacks_count ?? 0),
      openFeedbacksCount: Number(r.open_feedbacks_count ?? 0),
      reportsCount: Number(r.reports_count ?? 0),
      openReportsCount: Number(r.open_reports_count ?? 0),
      collectionsCount: Number(r.collections_count ?? 0),
      campaignsCount: Number(r.campaigns_count ?? 0),
      groupsCount: Number(r.groups_count ?? 0),
    };
  },
  ["admin-dashboard-counts"],
  {
    revalidate: 30,
    tags: [
      CACHE_TAGS.rewards,
      CACHE_TAGS.threads,
      CACHE_TAGS.feedbacks,
      CACHE_TAGS.reports,
      CACHE_TAGS.collections,
      CACHE_TAGS.campaigns,
      CACHE_TAGS.studyGroups,
      CACHE_TAGS.leaderboard,
    ],
  }
);

export async function getAdminDashboardCounts(): Promise<AdminDashboardCounts> {
  if (!isDatabaseConfigured()) {
    return {
      rewardsCount: 0,
      redemptionsCount: 0,
      pendingRedemptionsCount: 0,
      studentsCount: 0,
      threadsCount: 0,
      repliesCount: 0,
      feedbacksCount: 0,
      openFeedbacksCount: 0,
      reportsCount: 0,
      openReportsCount: 0,
      collectionsCount: 0,
      campaignsCount: 0,
      groupsCount: 0,
    };
  }
  return getCachedAdminDashboardCounts();
}

export async function listAdminRewardsPaginated(params: {
  page?: number;
  pageSize?: number;
} = {}): Promise<PaginatedResult<RewardItem>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    8
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT *, COUNT(*) OVER()::int AS total_count
    FROM public.rewards
    ORDER BY points_cost ASC, created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`SELECT COUNT(*)::int AS total_count FROM public.rewards`;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: RewardItem[] = rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ""),
    imageUrl: r.image_url ? String(r.image_url) : null,
    pointsCost: Number(r.points_cost),
    stock: Number(r.stock),
    isActive: Boolean(r.is_active),
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}


export async function listAdminRedemptionsPaginated(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  query?: string;
} = {}): Promise<PaginatedResult<RedemptionItem>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    10
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const statusFilter =
    params.status && params.status !== "all" ? params.status : null;
  const searchPattern = params.query?.trim()
    ? `%${params.query.trim()}%`
    : null;

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT
      rd.*,
      rw.name AS reward_name,
      rw.image_url AS reward_image_url,
      p.display_name AS user_display_name,
      p.email AS user_email,
      COUNT(*) OVER()::int AS total_count
    FROM public.redemptions rd
    JOIN public.rewards rw ON rw.id = rd.reward_id
    JOIN public.profiles p ON p.id = rd.user_id
    WHERE (${statusFilter}::text IS NULL OR rd.status = ${statusFilter})
      AND (
        ${searchPattern}::text IS NULL
        OR p.display_name ILIKE ${searchPattern}
        OR p.email ILIKE ${searchPattern}
        OR rw.name ILIKE ${searchPattern}
        OR rd.student_note ILIKE ${searchPattern}
        OR rd.admin_note ILIKE ${searchPattern}
      )
    ORDER BY
      CASE WHEN rd.status = 'pending' THEN 0 WHEN rd.status = 'approved' THEN 1 ELSE 2 END,
      rd.created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS total_count
      FROM public.redemptions rd
      JOIN public.rewards rw ON rw.id = rd.reward_id
      JOIN public.profiles p ON p.id = rd.user_id
      WHERE (${statusFilter}::text IS NULL OR rd.status = ${statusFilter})
        AND (
          ${searchPattern}::text IS NULL
          OR p.display_name ILIKE ${searchPattern}
          OR p.email ILIKE ${searchPattern}
          OR rw.name ILIKE ${searchPattern}
          OR rd.student_note ILIKE ${searchPattern}
          OR rd.admin_note ILIKE ${searchPattern}
        )
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: RedemptionItem[] = rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userDisplayName: String(r.user_display_name),
    userEmail: String(r.user_email),
    rewardId: String(r.reward_id),
    rewardName: String(r.reward_name),
    rewardImageUrl: r.reward_image_url ? String(r.reward_image_url) : null,
    pointsSpent: Number(r.points_spent),
    studentNote: String(r.student_note ?? ""),
    adminNote: String(r.admin_note ?? ""),
    status: r.status as RedemptionItem["status"],
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}


export async function listAdminStudentsPaginated(params: {
  page?: number;
  pageSize?: number;
  query?: string;
} = {}): Promise<PaginatedResult<UserProfile>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    15
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const searchPattern = params.query?.trim()
    ? `%${params.query.trim()}%`
    : null;

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT *, COUNT(*) OVER()::int AS total_count
    FROM public.profiles
    WHERE (
      ${searchPattern}::text IS NULL
      OR display_name ILIKE ${searchPattern}
      OR nickname ILIKE ${searchPattern}
      OR email ILIKE ${searchPattern}
    )
    ORDER BY role ASC, points_balance DESC, created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS total_count
      FROM public.profiles
      WHERE (
        ${searchPattern}::text IS NULL
        OR display_name ILIKE ${searchPattern}
        OR nickname ILIKE ${searchPattern}
        OR email ILIKE ${searchPattern}
      )
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: UserProfile[] = rows.map((row) => {
    const createdAt = new Date(String(row.created_at)).toISOString();
    const joinedAt = row.joined_at
      ? new Date(String(row.joined_at)).toISOString()
      : createdAt;
    return {
      id: String(row.id),
      email: String(row.email),
      displayName: String(row.display_name),
      nickname: String(row.nickname ?? ""),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      bio: String(row.bio ?? ""),
      gradeLevel: String(row.grade_level ?? "THPT"),
      role: row.role === "admin" ? "admin" : "student",
      pointsBalance: Number(row.points_balance ?? 0),
      totalEarnedPoints: Number(row.total_earned_points ?? 0),
      solvedCount: Number(row.solved_count ?? 0),
      isBanned: Boolean(row.is_banned),
      joinedAt,
      createdAt,
    };
  });

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}


export async function listAdminThreadsPaginated(params: {
  page?: number;
  pageSize?: number;
  threadType?: ThreadType | "all";
  query?: string;
} = {}): Promise<PaginatedResult<AdminThreadManageItem>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    12
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const typeFilter =
    params.threadType && params.threadType !== "all" ? params.threadType : null;
  const searchPattern = params.query?.trim()
    ? `%${params.query.trim()}%`
    : null;

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT
      t.id,
      t.title,
      t.thread_type,
      t.challenge_ends_at,
      t.grade_tag,
      t.status,
      t.bounty_points,
      t.author_reward_points,
      t.is_pinned,
      t.reply_count,
      t.view_count,
      t.created_at,
      c.name AS category_name,
      p.id AS author_id,
      p.display_name AS author_name,
      p.email AS author_email,
      p.is_banned AS author_banned,
      COUNT(*) OVER()::int AS total_count
    FROM public.threads t
    JOIN public.profiles p ON p.id = t.author_id
    JOIN public.categories c ON c.id = t.category_id
    WHERE (${typeFilter}::text IS NULL OR t.thread_type = ${typeFilter})
      AND (
        ${searchPattern}::text IS NULL
        OR t.title ILIKE ${searchPattern}
        OR p.display_name ILIKE ${searchPattern}
        OR p.email ILIKE ${searchPattern}
        OR c.name ILIKE ${searchPattern}
      )
    ORDER BY t.created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS total_count
      FROM public.threads t
      JOIN public.profiles p ON p.id = t.author_id
      JOIN public.categories c ON c.id = t.category_id
      WHERE (${typeFilter}::text IS NULL OR t.thread_type = ${typeFilter})
        AND (
          ${searchPattern}::text IS NULL
          OR t.title ILIKE ${searchPattern}
          OR p.display_name ILIKE ${searchPattern}
          OR p.email ILIKE ${searchPattern}
          OR c.name ILIKE ${searchPattern}
        )
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: AdminThreadManageItem[] = rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    threadType: normalizeThreadType(r.thread_type),
    challengeEndsAt: r.challenge_ends_at
      ? new Date(String(r.challenge_ends_at)).toISOString()
      : null,
    gradeTag: String(r.grade_tag ?? "Chung"),
    categoryName: String(r.category_name),
    status: (r.status as "open" | "solved" | "closed") ?? "open",
    bountyPoints: Number(r.bounty_points ?? 0),
    authorRewardPoints: Number(r.author_reward_points ?? 0),
    isPinned: Boolean(r.is_pinned),
    replyCount: Number(r.reply_count ?? 0),
    viewCount: Number(r.view_count ?? 0),
    createdAt: new Date(String(r.created_at)).toISOString(),
    authorId: String(r.author_id),
    authorName: String(r.author_name),
    authorEmail: String(r.author_email),
    authorBanned: Boolean(r.author_banned),
  }));

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}


export async function listAdminFeedbacksPaginated(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  query?: string;
} = {}): Promise<PaginatedResult<FeedbackItem>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    10
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const statusFilter =
    params.status && params.status !== "all" ? params.status : null;
  const searchPattern = params.query?.trim()
    ? `%${params.query.trim()}%`
    : null;

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT
      f.*,
      COALESCE(p.display_name, NULLIF(f.contact_name, ''), 'Khách') AS author_name,
      COALESCE(p.email, f.contact_email, '') AS resolved_email,
      COUNT(*) OVER()::int AS total_count
    FROM public.feedbacks f
    LEFT JOIN public.profiles p ON p.id = f.user_id
    WHERE (${statusFilter}::text IS NULL OR f.status = ${statusFilter})
      AND (
        ${searchPattern}::text IS NULL
        OR f.title ILIKE ${searchPattern}
        OR f.description ILIKE ${searchPattern}
        OR COALESCE(p.display_name, f.contact_name, '') ILIKE ${searchPattern}
      )
    ORDER BY
      CASE
        WHEN f.status = 'open' THEN 0
        WHEN f.status = 'in_progress' THEN 1
        ELSE 2
      END,
      f.created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS total_count
      FROM public.feedbacks f
      LEFT JOIN public.profiles p ON p.id = f.user_id
      WHERE (${statusFilter}::text IS NULL OR f.status = ${statusFilter})
        AND (
          ${searchPattern}::text IS NULL
          OR f.title ILIKE ${searchPattern}
          OR f.description ILIKE ${searchPattern}
          OR COALESCE(p.display_name, f.contact_name, '') ILIKE ${searchPattern}
        )
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: FeedbackItem[] = rows.map((r) => ({
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    authorName: String(r.author_name),
    contactEmail: String(r.resolved_email ?? ""),
    category: (r.category as FeedbackCategory) ?? "bug",
    title: String(r.title),
    description: String(r.description),
    pageUrl: String(r.page_url ?? ""),
    imageUrls: Array.isArray(r.image_urls) ? (r.image_urls as string[]) : [],
    status: (r.status as FeedbackStatus) ?? "open",
    adminReply: String(r.admin_reply ?? ""),
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}

export async function listAdminReportsPaginated(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  query?: string;
} = {}): Promise<PaginatedResult<ContentReportItem>> {
  const { page, pageSize, offset } = normalizePagination(
    params.page,
    params.pageSize,
    10
  );
  if (!isDatabaseConfigured()) {
    return buildPaginatedResult([], 0, page, pageSize);
  }

  const statusFilter =
    params.status && params.status !== "all" ? params.status : null;
  const searchPattern = params.query?.trim()
    ? `%${params.query.trim()}%`
    : null;

  const sql = getSql();
  const fetchRows = (off: number) => sql`
    SELECT
      cr.*,
      rep.display_name AS reporter_name,
      rep.email AS reporter_email,
      res.display_name AS resolved_by_name,
      t.title AS target_thread_title,
      ta.display_name AS target_thread_author_name,
      r.thread_id AS target_reply_thread_id,
      LEFT(r.content, 160) AS target_reply_excerpt,
      ra.display_name AS target_reply_author_name,
      u.display_name AS target_user_name,
      COUNT(*) OVER()::int AS total_count
    FROM public.content_reports cr
    JOIN public.profiles rep ON rep.id = cr.reporter_id
    LEFT JOIN public.profiles res ON res.id = cr.resolved_by
    LEFT JOIN public.threads t
      ON cr.target_type = 'thread' AND t.id = cr.target_id
    LEFT JOIN public.profiles ta ON ta.id = t.author_id
    LEFT JOIN public.replies r
      ON cr.target_type = 'reply' AND r.id = cr.target_id
    LEFT JOIN public.profiles ra ON ra.id = r.author_id
    LEFT JOIN public.profiles u
      ON cr.target_type = 'user' AND u.id = cr.target_id
    WHERE (${statusFilter}::text IS NULL OR cr.status = ${statusFilter})
      AND (
        ${searchPattern}::text IS NULL
        OR rep.display_name ILIKE ${searchPattern}
        OR rep.email ILIKE ${searchPattern}
        OR cr.detail ILIKE ${searchPattern}
        OR cr.resolution_note ILIKE ${searchPattern}
        OR COALESCE(t.title, '') ILIKE ${searchPattern}
        OR COALESCE(r.content, '') ILIKE ${searchPattern}
        OR COALESCE(u.display_name, '') ILIKE ${searchPattern}
      )
    ORDER BY
      CASE WHEN cr.status = 'open' THEN 0 ELSE 1 END,
      cr.created_at DESC
    LIMIT ${pageSize}
    OFFSET ${off}
  `;

  let effectivePage = page;
  let rows = await fetchRows(offset);
  let totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;

  if (rows.length === 0 && page > 1) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS total_count
      FROM public.content_reports cr
      JOIN public.profiles rep ON rep.id = cr.reporter_id
      LEFT JOIN public.threads t
        ON cr.target_type = 'thread' AND t.id = cr.target_id
      LEFT JOIN public.replies r
        ON cr.target_type = 'reply' AND r.id = cr.target_id
      LEFT JOIN public.profiles u
        ON cr.target_type = 'user' AND u.id = cr.target_id
      WHERE (${statusFilter}::text IS NULL OR cr.status = ${statusFilter})
        AND (
          ${searchPattern}::text IS NULL
          OR rep.display_name ILIKE ${searchPattern}
          OR rep.email ILIKE ${searchPattern}
          OR cr.detail ILIKE ${searchPattern}
          OR cr.resolution_note ILIKE ${searchPattern}
          OR COALESCE(t.title, '') ILIKE ${searchPattern}
          OR COALESCE(r.content, '') ILIKE ${searchPattern}
          OR COALESCE(u.display_name, '') ILIKE ${searchPattern}
        )
    `;
    totalCount = Number(countRows[0]?.total_count ?? 0);
    if (totalCount > 0) {
      effectivePage = Math.max(1, Math.ceil(totalCount / pageSize));
      rows = await fetchRows((effectivePage - 1) * pageSize);
    } else {
      effectivePage = 1;
    }
  }

  const items: ContentReportItem[] = rows.map((row) => {
    const targetType = String(row.target_type) as ReportTargetType;
    const targetId = String(row.target_id);

    let targetLabel = "Nội dung đã bị xóa";
    let targetHref: string | null = null;
    let targetAuthorName: string | null = null;

    if (targetType === "thread") {
      if (row.target_thread_title) {
        targetLabel = String(row.target_thread_title);
        targetHref = `/threads/${targetId}`;
      }
      targetAuthorName = row.target_thread_author_name
        ? String(row.target_thread_author_name)
        : null;
    } else if (targetType === "reply") {
      if (row.target_reply_excerpt) {
        targetLabel = String(row.target_reply_excerpt).replace(/\s+/g, " ").trim();
      }
      if (row.target_reply_thread_id) {
        targetHref = `/threads/${String(row.target_reply_thread_id)}`;
      }
      targetAuthorName = row.target_reply_author_name
        ? String(row.target_reply_author_name)
        : null;
    } else {
      if (row.target_user_name) {
        targetLabel = String(row.target_user_name);
        targetHref = `/members/${targetId}`;
      }
    }

    return {
      id: String(row.id),
      reporterId: String(row.reporter_id),
      reporterName: String(row.reporter_name),
      reporterEmail: String(row.reporter_email ?? ""),
      targetType,
      targetId,
      targetLabel,
      targetHref,
      targetAuthorName,
      reason: String(row.reason) as ReportReason,
      detail: String(row.detail ?? ""),
      status: String(row.status) as ReportStatus,
      resolvedById: row.resolved_by ? String(row.resolved_by) : null,
      resolvedByName: row.resolved_by_name ? String(row.resolved_by_name) : null,
      resolutionNote: String(row.resolution_note ?? ""),
      createdAt: new Date(String(row.created_at)).toISOString(),
      resolvedAt: row.resolved_at
        ? new Date(String(row.resolved_at)).toISOString()
        : null,
    };
  });

  return buildPaginatedResult(items, totalCount, effectivePage, pageSize);
}

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS, getStudyGroupCacheTag } from "./cache-tags";
import { getSql } from "./db";
import { isDatabaseConfigured } from "./env";
import { normalizePagination } from "./pagination";
import { normalizeThreadType } from "./rules";
import {
  isStudyGroupMemberRole,
  normalizeStudyGroupCoverColor,
} from "./study-group-rules";
import type {
  AdminStudyGroupItem,
  AdminStudyGroupMemberPreview,
  PaginatedThreadsResult,
  StudyGroupContributorItem,
  StudyGroupDetail,
  StudyGroupMemberItem,
  StudyGroupRef,
  StudyGroupSummary,
  ThreadSummary,
} from "./types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SelectableStudyGroupOption extends StudyGroupRef {
  categoryId: number | null;
}

interface StudyGroupSidebarData {
  members: StudyGroupMemberItem[];
  topContributors: StudyGroupContributorItem[];
}

function mapThreadSummaryRow(r: Record<string, unknown>): ThreadSummary {
  return {
    id: String(r.id),
    title: String(r.title),
    contentPreview: String(r.content_preview ?? ""),
    imageCount: Number(r.image_count ?? 0),
    gradeTag: String(r.grade_tag ?? "Chung"),
    threadType: normalizeThreadType(r.thread_type),
    challengeEndsAt: r.challenge_ends_at
      ? new Date(String(r.challenge_ends_at)).toISOString()
      : null,
    bountyPoints: Number(r.bounty_points ?? 10),
    authorRewardPoints: Number(r.author_reward_points ?? 0),
    status: (r.status as "open" | "solved" | "closed") ?? "open",
    acceptedReplyId: r.accepted_reply_id ? String(r.accepted_reply_id) : null,
    isPinned: Boolean(r.is_pinned),
    viewCount: Number(r.view_count ?? 0),
    replyCount: Number(r.reply_count ?? 0),
    createdAt: new Date(String(r.created_at)).toISOString(),
    author: {
      id: String(r.author_id),
      displayName: String(r.author_name),
      nickname: String(r.author_nickname ?? ""),
      avatarUrl: r.author_avatar ? String(r.author_avatar) : null,
      gradeLevel: String(r.author_grade ?? "THPT"),
      role: r.author_role === "admin" ? "admin" : "student",
    },
    category: {
      id: Number(r.category_id),
      slug: String(r.category_slug),
      name: String(r.category_name),
      color: String(r.category_color ?? "blue"),
    },
  };
}

function mapStudyGroupSummaryRow(
  r: Record<string, unknown>
): StudyGroupSummary {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description ?? ""),
    categoryId:
      r.category_id !== null && r.category_id !== undefined
        ? Number(r.category_id)
        : null,
    categoryName: r.category_name ? String(r.category_name) : null,
    categorySlug: r.category_slug ? String(r.category_slug) : null,
    coverColor: normalizeStudyGroupCoverColor(
      r.cover_color ? String(r.cover_color) : "blue"
    ),
    isPublic: Boolean(r.is_public),
    isArchived: Boolean(r.is_archived),
    memberCount: Number(r.member_count ?? 0),
    threadCount: Number(r.thread_count ?? 0),
    solvedThreadCount: Number(r.solved_thread_count ?? 0),
    createdByName: r.created_by_name ? String(r.created_by_name) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

const getCachedPublicStudyGroups = unstable_cache(
  async (): Promise<StudyGroupSummary[]> => {
    const sql = getSql();
    const rows = await sql`
      WITH active_groups AS (
        SELECT
          g.id,
          g.slug,
          g.name,
          g.description,
          g.category_id,
          g.cover_color,
          g.is_public,
          g.is_archived,
          g.created_by,
          g.created_at,
          g.updated_at
        FROM public.study_groups g
        WHERE g.is_public = TRUE
          AND g.is_archived = FALSE
        ORDER BY g.updated_at DESC, g.created_at DESC
        LIMIT 60
      ),
      mc AS (
        SELECT m.group_id, COUNT(*)::int AS member_count
        FROM public.study_group_members m
        JOIN public.profiles p ON p.id = m.user_id
        WHERE m.group_id IN (SELECT id FROM active_groups)
          AND p.is_banned = FALSE
        GROUP BY m.group_id
      ),
      tc AS (
        SELECT
          t.group_id,
          COUNT(*)::int AS thread_count,
          COUNT(*) FILTER (WHERE t.status = 'solved')::int AS solved_thread_count
        FROM public.threads t
        WHERE t.group_id IN (SELECT id FROM active_groups)
        GROUP BY t.group_id
      )
      SELECT
        g.id,
        g.slug,
        g.name,
        g.description,
        g.category_id,
        g.cover_color,
        g.is_public,
        g.is_archived,
        g.created_at,
        g.updated_at,
        c.name AS category_name,
        c.slug AS category_slug,
        creator.display_name AS created_by_name,
        COALESCE(mc.member_count, 0)::int AS member_count,
        COALESCE(tc.thread_count, 0)::int AS thread_count,
        COALESCE(tc.solved_thread_count, 0)::int AS solved_thread_count
      FROM active_groups g
      LEFT JOIN public.categories c ON c.id = g.category_id
      LEFT JOIN public.profiles creator ON creator.id = g.created_by
      LEFT JOIN mc ON mc.group_id = g.id
      LEFT JOIN tc ON tc.group_id = g.id
      ORDER BY g.updated_at DESC, g.created_at DESC
    `;
    return rows.map(mapStudyGroupSummaryRow);
  },
  ["study-groups-public"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.studyGroups, CACHE_TAGS.studyGroupsList],
  }
);

export const listPublicStudyGroups = cache(
  async (): Promise<StudyGroupSummary[]> => {
    if (!isDatabaseConfigured()) return [];
    return getCachedPublicStudyGroups();
  }
);

/**
 * Derive SEO metadata from the single-key cached public groups list (0 extra DB queries,
 * zero arbitrary 404 slug cache pollution).
 */
export const getStudyGroupSeoMeta = cache(async (slug: string) => {
  const normalized = slug.trim().toLowerCase();
  if (!isDatabaseConfigured() || !normalized) return null;
  const publicGroups = await listPublicStudyGroups();
  const match = publicGroups.find((g) => g.slug === normalized);
  if (!match) return null;
  return {
    name: match.name,
    description: match.description,
    memberCount: match.memberCount,
    threadCount: match.threadCount,
  };
});

async function fetchStudyGroupSidebarFromDb(
  groupId: string
): Promise<StudyGroupSidebarData> {
  const sql = getSql();
  const [memberRows, contributorRows] = await Promise.all([
    sql`
      SELECT
        m.user_id,
        m.role,
        m.joined_at,
        p.display_name,
        p.avatar_url,
        p.grade_level
      FROM public.study_group_members m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.group_id = ${groupId}::uuid
        AND p.is_banned = FALSE
      ORDER BY m.role ASC, m.joined_at ASC
      LIMIT 20
    `,
    sql`
      WITH thread_stats AS (
        SELECT
          t.author_id AS user_id,
          COUNT(*)::int AS threads_count
        FROM public.threads t
        WHERE t.group_id = ${groupId}::uuid
        GROUP BY t.author_id
      ),
      reply_stats AS (
        SELECT
          r.author_id AS user_id,
          COUNT(*)::int AS replies_count,
          COUNT(*) FILTER (WHERE r.is_accepted = TRUE)::int AS accepted_count
        FROM public.replies r
        JOIN public.threads t ON t.id = r.thread_id
        WHERE t.group_id = ${groupId}::uuid
          AND NOT (
            t.thread_type = 'challenge'
            AND t.status = 'open'
            AND t.challenge_ends_at IS NOT NULL
            AND t.challenge_ends_at > NOW()
          )
        GROUP BY r.author_id
      ),
      combined AS (
        SELECT
          COALESCE(ts.user_id, rs.user_id) AS user_id,
          COALESCE(ts.threads_count, 0)::int AS group_threads_count,
          COALESCE(rs.replies_count, 0)::int AS group_replies_count,
          COALESCE(rs.accepted_count, 0)::int AS group_accepted_count
        FROM thread_stats ts
        FULL OUTER JOIN reply_stats rs ON rs.user_id = ts.user_id
      )
      SELECT
        c.user_id,
        p.display_name,
        p.avatar_url,
        p.grade_level,
        COALESCE(m.role, 'member') AS member_role,
        c.group_threads_count,
        c.group_replies_count,
        c.group_accepted_count,
        (c.group_accepted_count * 5 + c.group_threads_count * 2 + c.group_replies_count)::int AS contribution_score
      FROM combined c
      JOIN public.profiles p ON p.id = c.user_id
      LEFT JOIN public.study_group_members m
        ON m.group_id = ${groupId}::uuid AND m.user_id = c.user_id
      WHERE p.is_banned = FALSE
        AND (c.group_accepted_count * 5 + c.group_threads_count * 2 + c.group_replies_count) > 0
      ORDER BY contribution_score DESC, c.group_accepted_count DESC, c.group_threads_count DESC
      LIMIT 8
    `,
  ]);

  const members: StudyGroupMemberItem[] = memberRows.map((r) => ({
    userId: String(r.user_id),
    displayName: String(r.display_name),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
    gradeLevel: String(r.grade_level ?? "THPT"),
    role: isStudyGroupMemberRole(r.role) ? r.role : "member",
    joinedAt: new Date(String(r.joined_at)).toISOString(),
  }));

  const topContributors: StudyGroupContributorItem[] = contributorRows.map(
    (r) => ({
      userId: String(r.user_id),
      displayName: String(r.display_name),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      gradeLevel: String(r.grade_level ?? "THPT"),
      role: isStudyGroupMemberRole(r.member_role) ? r.member_role : "member",
      groupThreadsCount: Number(r.group_threads_count ?? 0),
      groupRepliesCount: Number(r.group_replies_count ?? 0),
      groupAcceptedCount: Number(r.group_accepted_count ?? 0),
      contributionScore: Number(r.contribution_score ?? 0),
    })
  );

  return { members, topContributors };
}

function getCachedStudyGroupSidebar(
  groupId: string,
  slug: string
): Promise<StudyGroupSidebarData> {
  const fn = unstable_cache(
    async () => fetchStudyGroupSidebarFromDb(groupId),
    ["study-group-sidebar", groupId],
    {
      revalidate: 120,
      tags: [CACHE_TAGS.studyGroups, getStudyGroupCacheTag(slug)],
    }
  );
  return fn();
}

async function fetchStudyGroupHeaderAndThreadsFromDb(params: {
  normalizedSlug: string;
  page: number;
  pageSize: number;
  includeHidden: boolean;
  viewerId?: string | null;
  excludeAuthorIds?: string[];
}): Promise<{ group: StudyGroupSummary; threads: PaginatedThreadsResult } | null> {
  const sql = getSql();
  const safeViewerId =
    params.viewerId && UUID_REGEX.test(params.viewerId)
      ? params.viewerId
      : null;

  const groupRows = await sql`
    WITH target_group AS (
      SELECT
        g.id,
        g.slug,
        g.name,
        g.description,
        g.category_id,
        g.cover_color,
        g.is_public,
        g.is_archived,
        g.created_by,
        g.created_at,
        g.updated_at
      FROM public.study_groups g
      WHERE g.slug = ${params.normalizedSlug}
        AND (
          ${params.includeHidden}::boolean
          OR (g.is_public = TRUE AND g.is_archived = FALSE)
          OR (
            g.is_archived = FALSE
            AND ${safeViewerId}::uuid IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.study_group_members sgm
              WHERE sgm.group_id = g.id
                AND sgm.user_id = ${safeViewerId}::uuid
            )
          )
        )
      LIMIT 1
    ),
    mc AS (
      SELECT m.group_id, COUNT(*)::int AS member_count
      FROM public.study_group_members m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.group_id IN (SELECT id FROM target_group)
        AND p.is_banned = FALSE
      GROUP BY m.group_id
    ),
    tc AS (
      SELECT
        t.group_id,
        COUNT(*)::int AS thread_count,
        COUNT(*) FILTER (WHERE t.status = 'solved')::int AS solved_thread_count
      FROM public.threads t
      WHERE t.group_id IN (SELECT id FROM target_group)
      GROUP BY t.group_id
    )
    SELECT
      g.id,
      g.slug,
      g.name,
      g.description,
      g.category_id,
      g.cover_color,
      g.is_public,
      g.is_archived,
      g.created_at,
      g.updated_at,
      c.name AS category_name,
      c.slug AS category_slug,
      creator.display_name AS created_by_name,
      COALESCE(mc.member_count, 0)::int AS member_count,
      COALESCE(tc.thread_count, 0)::int AS thread_count,
      COALESCE(tc.solved_thread_count, 0)::int AS solved_thread_count
    FROM target_group g
    LEFT JOIN public.categories c ON c.id = g.category_id
    LEFT JOIN public.profiles creator ON creator.id = g.created_by
    LEFT JOIN mc ON mc.group_id = g.id
    LEFT JOIN tc ON tc.group_id = g.id
    LIMIT 1
  `;

  if (groupRows.length === 0) return null;
  const group = mapStudyGroupSummaryRow(groupRows[0]);
  const groupId = group.id;

  const safeExcludeIds = (params.excludeAuthorIds ?? []).filter((id) =>
    UUID_REGEX.test(id)
  );
  const hasBlockFilter = safeExcludeIds.length > 0;

  const fetchThreadPage = async (offset: number) =>
    hasBlockFilter
      ? sql`
          SELECT
            t.id,
            t.title,
            LEFT(t.content, 200) AS content_preview,
            COALESCE(array_length(t.image_urls, 1), 0) AS image_count,
            t.grade_tag,
            t.thread_type,
            t.challenge_ends_at,
            t.bounty_points,
            t.author_reward_points,
            t.status,
            t.accepted_reply_id,
            t.is_pinned,
            t.view_count,
            t.reply_count,
            t.created_at,
            p.id AS author_id,
            p.display_name AS author_name,
            p.nickname AS author_nickname,
            p.avatar_url AS author_avatar,
            p.grade_level AS author_grade,
            p.role AS author_role,
            c.id AS category_id,
            c.slug AS category_slug,
            c.name AS category_name,
            c.color AS category_color,
            COUNT(*) OVER()::int AS total_count
          FROM public.threads t
          JOIN public.profiles p ON p.id = t.author_id
          JOIN public.categories c ON c.id = t.category_id
          WHERE t.group_id = ${groupId}::uuid
            AND NOT (t.author_id = ANY(${sql.array(safeExcludeIds)}::uuid[]))
          ORDER BY t.is_pinned DESC, t.created_at DESC
          LIMIT ${params.pageSize}
          OFFSET ${offset}
        `
      : sql`
          SELECT
            t.id,
            t.title,
            LEFT(t.content, 200) AS content_preview,
            COALESCE(array_length(t.image_urls, 1), 0) AS image_count,
            t.grade_tag,
            t.thread_type,
            t.challenge_ends_at,
            t.bounty_points,
            t.author_reward_points,
            t.status,
            t.accepted_reply_id,
            t.is_pinned,
            t.view_count,
            t.reply_count,
            t.created_at,
            p.id AS author_id,
            p.display_name AS author_name,
            p.nickname AS author_nickname,
            p.avatar_url AS author_avatar,
            p.grade_level AS author_grade,
            p.role AS author_role,
            c.id AS category_id,
            c.slug AS category_slug,
            c.name AS category_name,
            c.color AS category_color
          FROM public.threads t
          JOIN public.profiles p ON p.id = t.author_id
          JOIN public.categories c ON c.id = t.category_id
          WHERE t.group_id = ${groupId}::uuid
          ORDER BY t.is_pinned DESC, t.created_at DESC
          LIMIT ${params.pageSize}
          OFFSET ${offset}
        `;

  let totalCount = group.threadCount;
  let totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize));
  let effectivePage = Math.min(params.page, totalPages);
  let threadRows = await fetchThreadPage((effectivePage - 1) * params.pageSize);

  if (hasBlockFilter) {
    if (threadRows.length > 0) {
      totalCount = Number(threadRows[0].total_count ?? 0);
      totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize));
    } else {
      const countRows = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM public.threads t
        WHERE t.group_id = ${groupId}::uuid
          AND NOT (t.author_id = ANY(${sql.array(safeExcludeIds)}::uuid[]))
      `;
      totalCount = Number(countRows[0]?.cnt ?? 0);
      totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize));
      if (totalCount > 0 && effectivePage > totalPages) {
        effectivePage = totalPages;
        threadRows = await fetchThreadPage(
          (effectivePage - 1) * params.pageSize
        );
      } else if (totalCount === 0) {
        effectivePage = 1;
      }
    }
  }

  return {
    group,
    threads: {
      items: threadRows.map(mapThreadSummaryRow),
      totalCount,
      page: effectivePage,
      pageSize: params.pageSize,
      totalPages,
    },
  };
}

function getCachedPublicStudyGroupDefaultPage(
  groupId: string,
  slug: string
): Promise<{ group: StudyGroupSummary; threads: PaginatedThreadsResult } | null> {
  const fn = unstable_cache(
    async () =>
      fetchStudyGroupHeaderAndThreadsFromDb({
        normalizedSlug: slug,
        page: 1,
        pageSize: 15,
        includeHidden: false,
      }),
    ["study-group-detail-default", groupId],
    {
      revalidate: 60,
      tags: [CACHE_TAGS.studyGroups, getStudyGroupCacheTag(slug)],
    }
  );
  return fn();
}

export const getStudyGroupDetailBySlug = cache(
  async (
    slug: string,
    pageRaw = 1,
    pageSizeRaw = 15,
    options: {
      includeHidden?: boolean;
      viewerId?: string | null;
      excludeAuthorIds?: string[];
    } = {}
  ): Promise<StudyGroupDetail | null> => {
    const normalized = slug.trim().toLowerCase();
    if (!isDatabaseConfigured() || !normalized) return null;

    const { page, pageSize } = normalizePagination(pageRaw, pageSizeRaw, 15, 50);
    const includeHidden = Boolean(options.includeHidden);
    const excludeAuthorIds = (options.excludeAuthorIds ?? []).filter((id) =>
      UUID_REGEX.test(id)
    );

    // Check cached public list first so unknown 404 slugs never pollute unstable_cache
    const publicGroups = await listPublicStudyGroups();
    const publicMatch = publicGroups.find((g) => g.slug === normalized) ?? null;

    if (publicMatch && !includeHidden && excludeAuthorIds.length === 0) {
      const [headerAndThreads, sidebar] = await Promise.all([
        page === 1 && pageSize === 15
          ? getCachedPublicStudyGroupDefaultPage(publicMatch.id, normalized)
          : fetchStudyGroupHeaderAndThreadsFromDb({
              normalizedSlug: normalized,
              page,
              pageSize,
              includeHidden: false,
            }),
        getCachedStudyGroupSidebar(publicMatch.id, normalized),
      ]);

      if (!headerAndThreads) return null;
      return {
        group: headerAndThreads.group,
        threads: headerAndThreads.threads,
        members: sidebar.members,
        topContributors: sidebar.topContributors,
      };
    }

    // If not in public cache and caller is neither admin nor signed-in (cannot be private member), short-circuit 404
    if (!publicMatch && !includeHidden && !options.viewerId) {
      return null;
    }

    const headerAndThreads = await fetchStudyGroupHeaderAndThreadsFromDb({
      normalizedSlug: normalized,
      page,
      pageSize,
      includeHidden,
      viewerId: options.viewerId,
      excludeAuthorIds,
    });
    if (!headerAndThreads) return null;

    const sidebar =
      headerAndThreads.group.isPublic && !headerAndThreads.group.isArchived
        ? await getCachedStudyGroupSidebar(
            headerAndThreads.group.id,
            headerAndThreads.group.slug
          )
        : await fetchStudyGroupSidebarFromDb(headerAndThreads.group.id);

    return {
      group: headerAndThreads.group,
      threads: headerAndThreads.threads,
      members: sidebar.members,
      topContributors: sidebar.topContributors,
    };
  }
);

export async function listViewerJoinedGroupIds(
  userId: string | null | undefined
): Promise<string[]> {
  if (!isDatabaseConfigured() || !userId || !UUID_REGEX.test(userId)) {
    return [];
  }
  const sql = getSql();
  const rows = await sql`
    SELECT m.group_id
    FROM public.study_group_members m
    JOIN public.study_groups g ON g.id = m.group_id
    WHERE m.user_id = ${userId}::uuid
      AND g.is_archived = FALSE
    ORDER BY m.joined_at DESC
    LIMIT 20
  `;
  return rows.map((r) => String(r.group_id));
}

/**
 * Returns full StudyGroupSummary items for all non-archived groups the viewer has joined
 * (including private groups) so `/groups?tab=joined` and joined counters stay 100% consistent.
 */
export async function listViewerJoinedStudyGroups(
  userId: string | null | undefined
): Promise<StudyGroupSummary[]> {
  if (!isDatabaseConfigured() || !userId || !UUID_REGEX.test(userId)) {
    return [];
  }
  const sql = getSql();
  const rows = await sql`
    WITH joined_groups AS (
      SELECT
        g.id,
        g.slug,
        g.name,
        g.description,
        g.category_id,
        g.cover_color,
        g.is_public,
        g.is_archived,
        g.created_by,
        g.created_at,
        g.updated_at,
        m.joined_at
      FROM public.study_group_members m
      JOIN public.study_groups g ON g.id = m.group_id
      WHERE m.user_id = ${userId}::uuid
        AND g.is_archived = FALSE
      ORDER BY m.joined_at DESC
      LIMIT 20
    ),
    mc AS (
      SELECT m.group_id, COUNT(*)::int AS member_count
      FROM public.study_group_members m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.group_id IN (SELECT id FROM joined_groups)
        AND p.is_banned = FALSE
      GROUP BY m.group_id
    ),
    tc AS (
      SELECT
        t.group_id,
        COUNT(*)::int AS thread_count,
        COUNT(*) FILTER (WHERE t.status = 'solved')::int AS solved_thread_count
      FROM public.threads t
      WHERE t.group_id IN (SELECT id FROM joined_groups)
      GROUP BY t.group_id
    )
    SELECT
      g.id,
      g.slug,
      g.name,
      g.description,
      g.category_id,
      g.cover_color,
      g.is_public,
      g.is_archived,
      g.created_at,
      g.updated_at,
      c.name AS category_name,
      c.slug AS category_slug,
      creator.display_name AS created_by_name,
      COALESCE(mc.member_count, 0)::int AS member_count,
      COALESCE(tc.thread_count, 0)::int AS thread_count,
      COALESCE(tc.solved_thread_count, 0)::int AS solved_thread_count
    FROM joined_groups g
    LEFT JOIN public.categories c ON c.id = g.category_id
    LEFT JOIN public.profiles creator ON creator.id = g.created_by
    LEFT JOIN mc ON mc.group_id = g.id
    LEFT JOIN tc ON tc.group_id = g.id
    ORDER BY g.joined_at DESC
  `;
  return rows.map(mapStudyGroupSummaryRow);
}

/**
 * Single-query selectable study groups lookup that evaluates `profiles.role = 'admin'`
 * inside SQL so `/threads/new` can run it in parallel with `getCurrentUserProfile()`
 * without a sequential DB waterfall.
 */
export async function listSelectableStudyGroupsByUserId(
  userId: string | null | undefined
): Promise<SelectableStudyGroupOption[]> {
  if (!isDatabaseConfigured() || !userId || !UUID_REGEX.test(userId)) {
    return [];
  }
  const sql = getSql();
  const rows = await sql`
    SELECT g.id, g.slug, g.name, g.cover_color, g.category_id
    FROM public.study_groups g
    JOIN public.profiles viewer ON viewer.id = ${userId}::uuid
    WHERE g.is_archived = FALSE
      AND viewer.is_banned = FALSE
      AND (
        viewer.role = 'admin'
        OR EXISTS (
          SELECT 1
          FROM public.study_group_members m
          WHERE m.group_id = g.id
            AND m.user_id = viewer.id
        )
      )
    ORDER BY g.name ASC
    LIMIT 60
  `;

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    coverColor: normalizeStudyGroupCoverColor(
      r.cover_color ? String(r.cover_color) : "blue"
    ),
    categoryId:
      r.category_id !== null && r.category_id !== undefined
        ? Number(r.category_id)
        : null,
  }));
}

export async function listSelectableStudyGroupsForUser(
  userId: string | null | undefined,
  isAdmin: boolean
): Promise<SelectableStudyGroupOption[]> {
  if (!isDatabaseConfigured() || !userId || !UUID_REGEX.test(userId)) {
    return [];
  }
  const sql = getSql();
  const rows = isAdmin
    ? await sql`
        SELECT id, slug, name, cover_color, category_id
        FROM public.study_groups
        WHERE is_archived = FALSE
        ORDER BY name ASC
        LIMIT 60
      `
    : await sql`
        SELECT g.id, g.slug, g.name, g.cover_color, g.category_id
        FROM public.study_group_members m
        JOIN public.study_groups g ON g.id = m.group_id
        WHERE m.user_id = ${userId}::uuid
          AND g.is_archived = FALSE
        ORDER BY g.name ASC
        LIMIT 20
      `;

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    coverColor: normalizeStudyGroupCoverColor(
      r.cover_color ? String(r.cover_color) : "blue"
    ),
    categoryId:
      r.category_id !== null && r.category_id !== undefined
        ? Number(r.category_id)
        : null,
  }));
}

export async function listAdminStudyGroups(): Promise<AdminStudyGroupItem[]> {
  if (!isDatabaseConfigured()) return [];
  const sql = getSql();

  const groupRows = await sql`
    WITH selected_groups AS (
      SELECT
        g.id,
        g.slug,
        g.name,
        g.description,
        g.category_id,
        g.cover_color,
        g.is_public,
        g.is_archived,
        g.created_by,
        g.created_at,
        g.updated_at
      FROM public.study_groups g
      ORDER BY g.is_archived ASC, g.updated_at DESC, g.created_at DESC
      LIMIT 100
    ),
    mc AS (
      SELECT m.group_id, COUNT(*)::int AS member_count
      FROM public.study_group_members m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.group_id IN (SELECT id FROM selected_groups)
        AND p.is_banned = FALSE
      GROUP BY m.group_id
    ),
    tc AS (
      SELECT
        t.group_id,
        COUNT(*)::int AS thread_count,
        COUNT(*) FILTER (WHERE t.status = 'solved')::int AS solved_thread_count
      FROM public.threads t
      WHERE t.group_id IN (SELECT id FROM selected_groups)
      GROUP BY t.group_id
    )
    SELECT
      g.id,
      g.slug,
      g.name,
      g.description,
      g.category_id,
      g.cover_color,
      g.is_public,
      g.is_archived,
      g.created_at,
      g.updated_at,
      c.name AS category_name,
      c.slug AS category_slug,
      creator.display_name AS created_by_name,
      COALESCE(mc.member_count, 0)::int AS member_count,
      COALESCE(tc.thread_count, 0)::int AS thread_count,
      COALESCE(tc.solved_thread_count, 0)::int AS solved_thread_count
    FROM selected_groups g
    LEFT JOIN public.categories c ON c.id = g.category_id
    LEFT JOIN public.profiles creator ON creator.id = g.created_by
    LEFT JOIN mc ON mc.group_id = g.id
    LEFT JOIN tc ON tc.group_id = g.id
    ORDER BY g.is_archived ASC, g.updated_at DESC, g.created_at DESC
  `;

  return groupRows.map(mapStudyGroupSummaryRow);
}

/**
 * Lazy-load a single group's member preview list for Admin Portal when expanded,
 * avoiding full-table scans and eager PII over-fetching across all groups.
 */
export async function listAdminStudyGroupMembers(
  groupId: string,
  limitRaw = 30
): Promise<AdminStudyGroupMemberPreview[]> {
  if (!isDatabaseConfigured() || !UUID_REGEX.test(groupId)) return [];
  const limit = Math.min(100, Math.max(1, Math.floor(limitRaw)));
  const sql = getSql();

  const rows = await sql`
    SELECT
      m.user_id,
      m.role,
      m.joined_at,
      p.display_name,
      p.email,
      p.grade_level
    FROM public.study_group_members m
    JOIN public.profiles p ON p.id = m.user_id
    WHERE m.group_id = ${groupId}::uuid
      AND p.is_banned = FALSE
    ORDER BY m.role ASC, m.joined_at ASC
    LIMIT ${limit}
  `;

  return rows.map((r) => ({
    userId: String(r.user_id),
    displayName: String(r.display_name),
    email: String(r.email ?? ""),
    gradeLevel: String(r.grade_level ?? "THPT"),
    role: isStudyGroupMemberRole(r.role) ? r.role : "member",
    joinedAt: new Date(String(r.joined_at)).toISOString(),
  }));
}

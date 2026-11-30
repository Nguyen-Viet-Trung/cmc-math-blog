import { cache } from "react";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "./cache-tags";
import { getSql } from "./db";
import { isDatabaseConfigured } from "./env";
import { isFeatureEnabled } from "./feature-flags";
import { formatDateVNLocal, formatRelativeDate } from "./format";
import { normalizeOnboardingState } from "./onboarding";
import { isValidUuidFormat } from "./safety-rules";
import { getViewerBlockedUserIds } from "./safety-service";
import type {
  LearningCollectionProgressItem,
  LearningNextStepItem,
  LearningSummaryStats,
  LearningTopicProgressItem,
  PersonalLearningDashboard,
} from "./types";

export const TOPIC_ACTIVITY_WEIGHTS = {
  acceptedSolution: 3,
  threadPosted: 2,
  bookmarked: 1,
} as const;

export const MAX_LEARNING_COLLECTIONS = 4;
export const MAX_LEARNING_NEXT_STEPS = 6;
export const MAX_NEXT_STEP_UNANSWERED = 3;
export const MAX_NEXT_STEP_CAMPAIGNS = 2;
export const MAX_NEXT_STEP_BOOKMARKS = 2;

export interface RawTopicProgressInput {
  categoryId: number;
  slug: string;
  name: string;
  color: string;
  acceptedSolutions: number;
  threadsPosted: number;
  bookmarkedCount: number;
}

export interface UnansweredQuestionCandidate {
  id: string;
  title: string;
  bountyPoints: number;
  gradeTag: string;
  createdAt: string;
  categorySlug: string;
  categoryName: string;
  authorName: string;
}

export interface CachedUnansweredPoolItem extends UnansweredQuestionCandidate {
  authorId: string;
}

export interface CachedCollectionPoolItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverColor: string;
  updatedAt: string;
  threadIds: string[];
}

export interface CachedCampaignAwardMeta {
  id: string;
  badgeName: string;
  requiredCompletedCount: number;
}

export interface CachedActiveCampaignPoolItem {
  id: string;
  slug: string;
  title: string;
  startsAt: string;
  endsAt: string;
  threadIds: string[];
  awards: CachedCampaignAwardMeta[];
}

export interface ActiveCampaignCandidate {
  id: string;
  slug: string;
  title: string;
  endsAt: string;
  totalThreads: number;
  completedThreads: number;
  totalAwards: number;
  unlockedAwards: number;
  nextRequiredCount: number | null;
  nextBadgeName: string | null;
}

export interface BookmarkedUnsolvedCandidate {
  id: string;
  title: string;
  bountyPoints: number;
  replyCount: number;
  bookmarkedAt: string;
  categorySlug: string;
  categoryName: string;
}

function toNonNegativeInt(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

function toStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item)).filter((item) => item.length > 0);
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function computeTopicActivityScore(counts: {
  acceptedSolutions: number;
  threadsPosted: number;
  bookmarkedCount: number;
}): number {
  const accepted = toNonNegativeInt(counts.acceptedSolutions);
  const posted = toNonNegativeInt(counts.threadsPosted);
  const bookmarked = toNonNegativeInt(counts.bookmarkedCount);
  return (
    accepted * TOPIC_ACTIVITY_WEIGHTS.acceptedSolution +
    posted * TOPIC_ACTIVITY_WEIGHTS.threadPosted +
    bookmarked * TOPIC_ACTIVITY_WEIGHTS.bookmarked
  );
}

export function computeTopicProgress(
  rawCategories: readonly RawTopicProgressInput[],
  favoriteCategories: readonly string[] = []
): LearningTopicProgressItem[] {
  const favSet = new Set(
    favoriteCategories
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0)
  );

  const scored = rawCategories.map((cat) => {
    const acceptedSolutions = toNonNegativeInt(cat.acceptedSolutions);
    const threadsPosted = toNonNegativeInt(cat.threadsPosted);
    const bookmarkedCount = toNonNegativeInt(cat.bookmarkedCount);
    const activityScore = computeTopicActivityScore({
      acceptedSolutions,
      threadsPosted,
      bookmarkedCount,
    });
    const normalizedSlug = cat.slug.trim().toLowerCase();
    return {
      categoryId: Number(cat.categoryId),
      slug: cat.slug,
      name: cat.name,
      color: cat.color || "blue",
      acceptedSolutions,
      threadsPosted,
      bookmarkedCount,
      activityScore,
      isFavorite: favSet.has(normalizedSlug),
    };
  });

  const maxScore = scored.reduce(
    (max, item) => (item.activityScore > max ? item.activityScore : max),
    0
  );

  return scored.map((item) => {
    const activityPercent =
      maxScore > 0
        ? Math.min(100, Math.max(0, Math.round((item.activityScore / maxScore) * 100)))
        : 0;
    return {
      ...item,
      activityPercent,
    };
  });
}

export function computeCollectionProgressPercent(
  touchedCount: number,
  totalThreads: number
): number {
  const safeTotal = toNonNegativeInt(totalThreads);
  if (safeTotal === 0) return 0;
  const safeTouched = Math.min(safeTotal, toNonNegativeInt(touchedCount));
  return Math.min(100, Math.max(0, Math.round((safeTouched / safeTotal) * 100)));
}

export function computeActiveCollectionsProgress(
  collectionsPool: readonly CachedCollectionPoolItem[],
  solvedThreadIds: ReadonlySet<string>,
  bookmarkedThreadIds: ReadonlySet<string>,
  limit = MAX_LEARNING_COLLECTIONS
): LearningCollectionProgressItem[] {
  const ranked: Array<{
    item: LearningCollectionProgressItem;
    rank: number;
    updatedAtMs: number;
  }> = [];

  for (const col of collectionsPool) {
    const totalThreads = col.threadIds.length;
    if (totalThreads === 0) continue;

    let solvedByUserCount = 0;
    let bookmarkedByUserCount = 0;
    let touchedCount = 0;

    for (const threadId of col.threadIds) {
      const isSolved = solvedThreadIds.has(threadId);
      const isBookmarked = bookmarkedThreadIds.has(threadId);
      if (isSolved) solvedByUserCount += 1;
      if (isBookmarked) bookmarkedByUserCount += 1;
      if (isSolved || isBookmarked) touchedCount += 1;
    }

    const rank =
      touchedCount > 0 && touchedCount < totalThreads
        ? 0
        : touchedCount > 0
          ? 1
          : 2;

    ranked.push({
      rank,
      updatedAtMs: new Date(col.updatedAt).getTime() || 0,
      item: {
        id: col.id,
        slug: col.slug,
        title: col.title,
        description: col.description,
        coverColor: col.coverColor,
        totalThreads,
        solvedByUserCount,
        bookmarkedByUserCount,
        touchedCount,
        progressPercent: computeCollectionProgressPercent(
          touchedCount,
          totalThreads
        ),
      },
    });
  }

  ranked.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return b.updatedAtMs - a.updatedAtMs;
  });

  return ranked.slice(0, Math.max(0, limit)).map((entry) => entry.item);
}

export function computeActiveCampaignCandidates(
  campaignsPool: readonly CachedActiveCampaignPoolItem[],
  solvedThreadIds: ReadonlySet<string>,
  unlockedAwardIds: ReadonlySet<string>,
  nowMs = Date.now(),
  limit = 4
): ActiveCampaignCandidate[] {
  const candidates: ActiveCampaignCandidate[] = [];

  for (const camp of campaignsPool) {
    const startsAtMs = new Date(camp.startsAt).getTime();
    const endsAtMs = new Date(camp.endsAt).getTime();
    if (
      !Number.isFinite(startsAtMs) ||
      !Number.isFinite(endsAtMs) ||
      startsAtMs > nowMs ||
      endsAtMs < nowMs
    ) {
      continue;
    }

    const totalThreads = camp.threadIds.length;
    if (totalThreads === 0) continue;

    let completedThreads = 0;
    for (const threadId of camp.threadIds) {
      if (solvedThreadIds.has(threadId)) completedThreads += 1;
    }
    if (completedThreads >= totalThreads) continue;

    const totalAwards = camp.awards.length;
    let unlockedAwards = 0;
    let nextAward: CachedCampaignAwardMeta | null = null;

    for (const award of camp.awards) {
      if (unlockedAwardIds.has(award.id)) {
        unlockedAwards += 1;
      } else if (!nextAward) {
        nextAward = award;
      }
    }

    if (totalAwards > 0 && unlockedAwards >= totalAwards) continue;

    candidates.push({
      id: camp.id,
      slug: camp.slug,
      title: camp.title,
      endsAt: camp.endsAt,
      totalThreads,
      completedThreads,
      totalAwards,
      unlockedAwards,
      nextRequiredCount: nextAward
        ? toNonNegativeInt(nextAward.requiredCompletedCount)
        : null,
      nextBadgeName: nextAward ? nextAward.badgeName : null,
    });

    if (candidates.length >= limit) break;
  }

  return candidates;
}

export function filterUnansweredCandidates(
  pool: readonly CachedUnansweredPoolItem[],
  userId: string,
  blockedUserIds: ReadonlySet<string>,
  limit = 15
): UnansweredQuestionCandidate[] {
  const filtered: UnansweredQuestionCandidate[] = [];
  for (const item of pool) {
    if (item.authorId === userId) continue;
    if (blockedUserIds.has(item.authorId)) continue;
    filtered.push({
      id: item.id,
      title: item.title,
      bountyPoints: item.bountyPoints,
      gradeTag: item.gradeTag,
      createdAt: item.createdAt,
      categorySlug: item.categorySlug,
      categoryName: item.categoryName,
      authorName: item.authorName,
    });
    if (filtered.length >= limit) break;
  }
  return filtered;
}

export function buildLearningNextSteps(input: {
  unansweredCandidates: readonly UnansweredQuestionCandidate[];
  activeCampaignCandidates: readonly ActiveCampaignCandidate[];
  bookmarkedCandidates: readonly BookmarkedUnsolvedCandidate[];
  topicProgress: readonly LearningTopicProgressItem[];
  favoriteCategories: readonly string[];
  nowMs?: number;
}): LearningNextStepItem[] {
  const nowMs = input.nowMs ?? Date.now();
  const favSet = new Set(
    input.favoriteCategories
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0)
  );
  const scoreBySlug = new Map<string, number>();
  for (const topic of input.topicProgress) {
    scoreBySlug.set(topic.slug.trim().toLowerCase(), topic.activityScore);
  }

  // 1. Active campaigns with remaining challenges to unlock awards (up to 2)
  const seenCampaignIds = new Set<string>();
  const campaignSteps: LearningNextStepItem[] = [];
  for (const camp of input.activeCampaignCandidates) {
    if (!camp.id || seenCampaignIds.has(camp.id)) continue;
    const totalThreads = toNonNegativeInt(camp.totalThreads);
    const completedThreads = Math.min(
      totalThreads,
      toNonNegativeInt(camp.completedThreads)
    );
    const remainingThreads = totalThreads - completedThreads;
    const totalAwards = toNonNegativeInt(camp.totalAwards);
    const unlockedAwards = toNonNegativeInt(camp.unlockedAwards);

    if (remainingThreads <= 0) continue;
    if (totalAwards > 0 && unlockedAwards >= totalAwards) continue;

    seenCampaignIds.add(camp.id);

    const neededForNext =
      camp.nextRequiredCount !== null && camp.nextRequiredCount > completedThreads
        ? camp.nextRequiredCount - completedThreads
        : remainingThreads;

    const subtitle = camp.nextBadgeName
      ? `Còn ${neededForNext} thử thách để mở khóa huy hiệu "${camp.nextBadgeName}"`
      : `Đã hoàn thành ${completedThreads}/${totalThreads} thử thách trong giải đấu`;

    campaignSteps.push({
      id: `campaign:${camp.id}`,
      kind: "active_campaign",
      title: camp.title,
      subtitle,
      href: `/campaigns/${camp.slug}`,
      badgeText: `Còn ${remainingThreads} thử thách`,
      metaText: `Hạn ${formatDateVNLocal(camp.endsAt)}`,
      categorySlug: null,
      categoryName: "Giải đấu đang mở",
    });

    if (campaignSteps.length >= MAX_NEXT_STEP_CAMPAIGNS) break;
  }

  // 2. Unanswered questions prioritized by favorite categories -> lowest-activity categories -> newest
  const sortedUnanswered = [...input.unansweredCandidates].sort((a, b) => {
    const slugA = a.categorySlug.trim().toLowerCase();
    const slugB = b.categorySlug.trim().toLowerCase();
    const favA = favSet.has(slugA) ? 1 : 0;
    const favB = favSet.has(slugB) ? 1 : 0;
    if (favA !== favB) return favB - favA;

    const scoreA = scoreBySlug.get(slugA) ?? Number.MAX_SAFE_INTEGER;
    const scoreB = scoreBySlug.get(slugB) ?? Number.MAX_SAFE_INTEGER;
    if (scoreA !== scoreB) return scoreA - scoreB;

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const seenThreadIds = new Set<string>();
  const unansweredSteps: LearningNextStepItem[] = [];
  for (const q of sortedUnanswered) {
    if (!q.id || seenThreadIds.has(q.id)) continue;
    seenThreadIds.add(q.id);

    const isFav = favSet.has(q.categorySlug.trim().toLowerCase());
    const reasonHint = isFav
      ? "Thuộc chuyên mục yêu thích"
      : "Chuyên mục bạn ít hoạt động gần đây";

    unansweredSteps.push({
      id: `thread:${q.id}`,
      kind: "unanswered_question",
      title: q.title,
      subtitle: `${q.categoryName} · ${reasonHint}`,
      href: `/threads/${q.id}`,
      badgeText: q.bountyPoints > 0 ? `+${q.bountyPoints}đ` : "Chưa có lời giải",
      metaText: `${q.authorName} · ${formatRelativeDate(q.createdAt, nowMs)}`,
      categorySlug: q.categorySlug,
      categoryName: q.categoryName,
    });

    if (unansweredSteps.length >= MAX_NEXT_STEP_UNANSWERED) break;
  }

  // 3. Bookmarked unsolved threads (up to 2, deduplicated against unanswered threads)
  const bookmarkSteps: LearningNextStepItem[] = [];
  for (const b of input.bookmarkedCandidates) {
    if (!b.id || seenThreadIds.has(b.id)) continue;
    seenThreadIds.add(b.id);

    bookmarkSteps.push({
      id: `thread:${b.id}`,
      kind: "bookmarked_unsolved",
      title: b.title,
      subtitle: `${b.categoryName} · Bài bạn đã lưu trong Sổ tay`,
      href: `/threads/${b.id}`,
      badgeText: "Sổ tay chưa giải",
      metaText: `Lưu ${formatRelativeDate(b.bookmarkedAt, nowMs)} · ${toNonNegativeInt(b.replyCount)} thảo luận`,
      categorySlug: b.categorySlug,
      categoryName: b.categoryName,
    });

    if (bookmarkSteps.length >= MAX_NEXT_STEP_BOOKMARKS) break;
  }

  // Combine with balanced cap at MAX_LEARNING_NEXT_STEPS (6)
  // If 2 campaigns + 3 unanswered + 2 bookmarks = 7, trim unanswered to 2 so every bucket is visible.
  let finalUnanswered = unansweredSteps;
  const totalCount =
    campaignSteps.length + finalUnanswered.length + bookmarkSteps.length;
  if (totalCount > MAX_LEARNING_NEXT_STEPS) {
    const excess = totalCount - MAX_LEARNING_NEXT_STEPS;
    finalUnanswered = finalUnanswered.slice(
      0,
      Math.max(0, finalUnanswered.length - excess)
    );
  }

  return [...campaignSteps, ...finalUnanswered, ...bookmarkSteps].slice(
    0,
    MAX_LEARNING_NEXT_STEPS
  );
}

export function createEmptyLearningDashboard(
  displayName = ""
): PersonalLearningDashboard {
  return {
    displayName,
    favoriteCategories: [],
    summary: {
      totalSolvedThreads: 0,
      acceptedSolutionsCount: 0,
      helpfulExplanationsCount: 0,
      badgesCount: 0,
      bookmarksCount: 0,
      joinedGroupsCount: 0,
      threadsPostedCount: 0,
      totalEarnedPoints: 0,
    },
    topicProgress: [],
    activeCollections: [],
    nextSteps: [],
    hasAnyActivity: false,
  };
}

let cachedUnansweredPoolGetter:
  | (() => Promise<CachedUnansweredPoolItem[]>)
  | null = null;
let cachedCollectionsPoolGetter:
  | (() => Promise<CachedCollectionPoolItem[]>)
  | null = null;
let cachedActiveCampaignsPoolGetter:
  | (() => Promise<CachedActiveCampaignPoolItem[]>)
  | null = null;

function getCachedUnansweredQuestionsPool(): Promise<
  CachedUnansweredPoolItem[]
> {
  if (!cachedUnansweredPoolGetter) {
    cachedUnansweredPoolGetter = unstable_cache(
      async (): Promise<CachedUnansweredPoolItem[]> => {
        const sql = getSql();
        const rows = await sql`
          SELECT
            t.id,
            t.author_id,
            t.title,
            t.bounty_points,
            t.grade_tag,
            t.created_at,
            c.slug AS category_slug,
            c.name AS category_name,
            p.display_name AS author_name
          FROM public.threads t
          JOIN public.categories c ON c.id = t.category_id
          JOIN public.profiles p ON p.id = t.author_id
          WHERE t.thread_type = 'question'
            AND t.status = 'open'
            AND t.reply_count = 0
            AND p.is_banned = FALSE
          ORDER BY t.is_pinned DESC, t.created_at DESC
          LIMIT 40
        `;
        return rows.map((r) => ({
          id: String(r.id),
          authorId: String(r.author_id),
          title: String(r.title),
          bountyPoints: toNonNegativeInt(r.bounty_points),
          gradeTag: String(r.grade_tag ?? "Chung"),
          createdAt: new Date(String(r.created_at)).toISOString(),
          categorySlug: String(r.category_slug),
          categoryName: String(r.category_name),
          authorName: String(r.author_name),
        }));
      },
      ["learning-unanswered-questions-pool"],
      { revalidate: 60, tags: [CACHE_TAGS.threads, CACHE_TAGS.categories] }
    );
  }
  return cachedUnansweredPoolGetter();
}

function getCachedPublishedCollectionsPool(): Promise<
  CachedCollectionPoolItem[]
> {
  if (!cachedCollectionsPoolGetter) {
    cachedCollectionsPoolGetter = unstable_cache(
      async (): Promise<CachedCollectionPoolItem[]> => {
        const sql = getSql();
        const rows = await sql`
          WITH recent_cols AS (
            SELECT
              col.id,
              col.slug,
              col.title,
              col.description,
              col.cover_color,
              col.updated_at
            FROM public.collections col
            WHERE col.is_published = TRUE
            ORDER BY col.updated_at DESC, col.created_at DESC
            LIMIT 60
          )
          SELECT
            rc.id,
            rc.slug,
            rc.title,
            rc.description,
            rc.cover_color,
            rc.updated_at,
            ARRAY_AGG(ct.thread_id::text) AS thread_ids
          FROM recent_cols rc
          JOIN public.collection_threads ct ON ct.collection_id = rc.id
          GROUP BY
            rc.id,
            rc.slug,
            rc.title,
            rc.description,
            rc.cover_color,
            rc.updated_at
          ORDER BY rc.updated_at DESC
        `;
        return rows.map((r) => ({
          id: String(r.id),
          slug: String(r.slug),
          title: String(r.title),
          description: String(r.description ?? ""),
          coverColor: String(r.cover_color ?? "blue"),
          updatedAt: new Date(String(r.updated_at)).toISOString(),
          threadIds: toStringArray(r.thread_ids),
        }));
      },
      ["learning-published-collections-pool"],
      { revalidate: 120, tags: [CACHE_TAGS.collections, CACHE_TAGS.threads] }
    );
  }
  return cachedCollectionsPoolGetter();
}

function getCachedActiveCampaignsPool(): Promise<
  CachedActiveCampaignPoolItem[]
> {
  if (!cachedActiveCampaignsPoolGetter) {
    cachedActiveCampaignsPoolGetter = unstable_cache(
      async (): Promise<CachedActiveCampaignPoolItem[]> => {
        const sql = getSql();
        const rows = await sql`
          WITH active_camps AS (
            SELECT c.id, c.slug, c.title, c.starts_at, c.ends_at
            FROM public.campaigns c
            WHERE c.is_published = TRUE
              AND c.ends_at >= NOW()
              AND c.starts_at <= NOW()
            ORDER BY c.ends_at ASC
            LIMIT 10
          ),
          camp_threads AS (
            SELECT
              ct.campaign_id,
              ARRAY_AGG(ct.thread_id::text) AS thread_ids
            FROM public.campaign_threads ct
            JOIN active_camps ac ON ac.id = ct.campaign_id
            GROUP BY ct.campaign_id
          ),
          camp_awards AS (
            SELECT
              ca.campaign_id,
              JSONB_AGG(
                JSONB_BUILD_OBJECT(
                  'id', ca.id,
                  'badgeName', ca.badge_name,
                  'requiredCompletedCount', ca.required_completed_count
                )
                ORDER BY ca.required_completed_count ASC, ca.sort_order ASC
              ) AS awards
            FROM public.campaign_awards ca
            JOIN active_camps ac ON ac.id = ca.campaign_id
            GROUP BY ca.campaign_id
          )
          SELECT
            ac.id,
            ac.slug,
            ac.title,
            ac.starts_at,
            ac.ends_at,
            ct.thread_ids,
            COALESCE(ca.awards, '[]'::jsonb) AS awards
          FROM active_camps ac
          JOIN camp_threads ct ON ct.campaign_id = ac.id
          LEFT JOIN camp_awards ca ON ca.campaign_id = ac.id
          ORDER BY ac.ends_at ASC
        `;
        return rows.map((r) => ({
          id: String(r.id),
          slug: String(r.slug),
          title: String(r.title),
          startsAt: new Date(String(r.starts_at)).toISOString(),
          endsAt: new Date(String(r.ends_at)).toISOString(),
          threadIds: toStringArray(r.thread_ids),
          awards: parseJsonArray<CachedCampaignAwardMeta>(r.awards).map(
            (aw) => ({
              id: String(aw.id),
              badgeName: String(aw.badgeName ?? ""),
              requiredCompletedCount: toNonNegativeInt(
                aw.requiredCompletedCount
              ),
            })
          ),
        }));
      },
      ["learning-active-campaigns-pool"],
      { revalidate: 60, tags: [CACHE_TAGS.campaigns, CACHE_TAGS.threads] }
    );
  }
  return cachedActiveCampaignsPoolGetter();
}

async function fetchOptionalFeatureCounts(
  userId: string,
  collaborativeEnabled: boolean,
  studyGroupsEnabled: boolean
): Promise<{ helpfulExplanationsCount: number; joinedGroupsCount: number }> {
  if (!collaborativeEnabled && !studyGroupsEnabled) {
    return { helpfulExplanationsCount: 0, joinedGroupsCount: 0 };
  }

  const sql = getSql();
  if (collaborativeEnabled && studyGroupsEnabled) {
    const rows = await sql`
      SELECT
        (
          SELECT COUNT(*)::int
          FROM public.replies r
          WHERE r.author_id = ${userId}::uuid
            AND (r.is_best_explanation = TRUE OR r.explanation_votes_count > 0)
        ) AS helpful_explanations_count,
        (
          SELECT COUNT(*)::int
          FROM public.study_group_members sgm
          JOIN public.study_groups sg ON sg.id = sgm.group_id
          WHERE sgm.user_id = ${userId}::uuid
            AND sg.is_archived = FALSE
        ) AS joined_groups_count
    `;
    const row = rows[0];
    return {
      helpfulExplanationsCount: toNonNegativeInt(
        row?.helpful_explanations_count
      ),
      joinedGroupsCount: toNonNegativeInt(row?.joined_groups_count),
    };
  }

  if (collaborativeEnabled) {
    const rows = await sql`
      SELECT COUNT(*)::int AS helpful_explanations_count
      FROM public.replies r
      WHERE r.author_id = ${userId}::uuid
        AND (r.is_best_explanation = TRUE OR r.explanation_votes_count > 0)
    `;
    return {
      helpfulExplanationsCount: toNonNegativeInt(
        rows[0]?.helpful_explanations_count
      ),
      joinedGroupsCount: 0,
    };
  }

  const rows = await sql`
    SELECT COUNT(*)::int AS joined_groups_count
    FROM public.study_group_members sgm
    JOIN public.study_groups sg ON sg.id = sgm.group_id
    WHERE sgm.user_id = ${userId}::uuid
      AND sg.is_archived = FALSE
  `;
  return {
    helpfulExplanationsCount: 0,
    joinedGroupsCount: toNonNegativeInt(rows[0]?.joined_groups_count),
  };
}

interface RawBookmarkedCandidateJson {
  id: string;
  authorId: string;
  title: string;
  bountyPoints: number;
  replyCount: number;
  bookmarkedAt: string;
  categorySlug: string;
  categoryName: string;
}

async function fetchUserLearningSnapshot(userId: string) {
  const sql = getSql();
  const rows = await sql`
    WITH
      user_accepted_raw AS (
        SELECT r.thread_id
        FROM public.replies r
        WHERE r.author_id = ${userId}::uuid
          AND r.is_accepted = TRUE
      ),
      user_solved_threads AS (
        SELECT DISTINCT thread_id
        FROM user_accepted_raw
      ),
      user_accepted_by_cat AS (
        SELECT t.category_id, COUNT(*)::int AS accepted_solutions
        FROM user_solved_threads ust
        JOIN public.threads t ON t.id = ust.thread_id
        GROUP BY t.category_id
      ),
      user_threads_by_cat AS (
        SELECT t.category_id, COUNT(*)::int AS threads_posted
        FROM public.threads t
        WHERE t.author_id = ${userId}::uuid
        GROUP BY t.category_id
      ),
      user_bookmarks_raw AS (
        SELECT
          b.thread_id,
          b.created_at AS bookmarked_at,
          t.category_id,
          t.author_id,
          t.title,
          t.bounty_points,
          t.reply_count,
          t.status,
          t.thread_type,
          t.challenge_ends_at
        FROM public.thread_bookmarks b
        JOIN public.threads t ON t.id = b.thread_id
        WHERE b.user_id = ${userId}::uuid
      ),
      user_bookmarks_by_cat AS (
        SELECT category_id, COUNT(*)::int AS bookmarked_count
        FROM user_bookmarks_raw
        GROUP BY category_id
      ),
      user_bookmarked_unsolved AS (
        SELECT
          ub.thread_id AS id,
          ub.author_id,
          ub.title,
          ub.bounty_points,
          ub.reply_count,
          ub.bookmarked_at,
          c.slug AS category_slug,
          c.name AS category_name
        FROM user_bookmarks_raw ub
        JOIN public.categories c ON c.id = ub.category_id
        JOIN public.profiles p ON p.id = ub.author_id
        LEFT JOIN user_solved_threads ust ON ust.thread_id = ub.thread_id
        WHERE ub.status = 'open'
          AND ub.thread_type IN ('question', 'challenge')
          AND (
            ub.thread_type <> 'challenge'
            OR ub.challenge_ends_at IS NULL
            OR ub.challenge_ends_at > NOW()
          )
          AND p.is_banned = FALSE
          AND ust.thread_id IS NULL
        ORDER BY ub.bookmarked_at DESC
        LIMIT 12
      ),
      topic_progress_rows AS (
        SELECT
          c.id AS category_id,
          c.slug,
          c.name,
          c.color,
          c.sort_order,
          COALESCE(acc.accepted_solutions, 0)::int AS accepted_solutions,
          COALESCE(tp.threads_posted, 0)::int AS threads_posted,
          COALESCE(bm.bookmarked_count, 0)::int AS bookmarked_count
        FROM public.categories c
        LEFT JOIN user_accepted_by_cat acc ON acc.category_id = c.id
        LEFT JOIN user_threads_by_cat tp ON tp.category_id = c.id
        LEFT JOIN user_bookmarks_by_cat bm ON bm.category_id = c.id
      )
    SELECT
      p.display_name,
      p.total_earned_points,
      p.onboarding_state,
      (SELECT COUNT(*)::int FROM user_accepted_raw) AS accepted_solutions_count,
      COALESCE(
        (SELECT ARRAY_AGG(thread_id::text) FROM user_solved_threads),
        ARRAY[]::text[]
      ) AS solved_thread_ids,
      COALESCE(
        (SELECT ARRAY_AGG(thread_id::text) FROM user_bookmarks_raw),
        ARRAY[]::text[]
      ) AS bookmarked_thread_ids,
      COALESCE(
        (
          SELECT ARRAY_AGG(uca.award_id::text)
          FROM public.user_campaign_awards uca
          JOIN public.campaigns c ON c.id = uca.campaign_id
          WHERE uca.user_id = p.id
            AND c.is_published = TRUE
        ),
        ARRAY[]::text[]
      ) AS unlocked_award_ids,
      COALESCE(
        (
          SELECT JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'categoryId', tpr.category_id,
              'slug', tpr.slug,
              'name', tpr.name,
              'color', tpr.color,
              'acceptedSolutions', tpr.accepted_solutions,
              'threadsPosted', tpr.threads_posted,
              'bookmarkedCount', tpr.bookmarked_count
            )
            ORDER BY tpr.sort_order ASC, tpr.category_id ASC
          )
          FROM topic_progress_rows tpr
        ),
        '[]'::jsonb
      ) AS topic_rows,
      COALESCE(
        (
          SELECT JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'id', ubu.id,
              'authorId', ubu.author_id,
              'title', ubu.title,
              'bountyPoints', ubu.bounty_points,
              'replyCount', ubu.reply_count,
              'bookmarkedAt', ubu.bookmarked_at,
              'categorySlug', ubu.category_slug,
              'categoryName', ubu.category_name
            )
            ORDER BY ubu.bookmarked_at DESC
          )
          FROM user_bookmarked_unsolved ubu
        ),
        '[]'::jsonb
      ) AS bookmarked_candidates
    FROM public.profiles p
    WHERE p.id = ${userId}::uuid
    LIMIT 1
  `;
  return rows[0] ?? null;
}

async function fetchSharedLearningPools() {
  const unansweredPool = await getCachedUnansweredQuestionsPool();
  const collectionsPool = await getCachedPublishedCollectionsPool();
  const activeCampaignsPool = await getCachedActiveCampaignsPool();
  return { unansweredPool, collectionsPool, activeCampaignsPool };
}

export const getPersonalLearningDashboard = cache(
  async (userId: string): Promise<PersonalLearningDashboard> => {
    if (!isDatabaseConfigured() || !isValidUuidFormat(userId)) {
      return createEmptyLearningDashboard();
    }

    const collaborativeEnabled = isFeatureEnabled("collaborativeSolving");
    const studyGroupsEnabled = isFeatureEnabled("studyGroups");

    const [snapshotRow, blockedUserIds, sharedPools] = await Promise.all([
      fetchUserLearningSnapshot(userId),
      getViewerBlockedUserIds(userId),
      fetchSharedLearningPools(),
    ]);

    if (!snapshotRow) {
      return createEmptyLearningDashboard();
    }

    const optionalCounts = await fetchOptionalFeatureCounts(
      userId,
      collaborativeEnabled,
      studyGroupsEnabled
    );

    const onboardingState = normalizeOnboardingState(
      snapshotRow.onboarding_state
    );

    const solvedThreadIds = new Set(toStringArray(snapshotRow.solved_thread_ids));
    const bookmarkedThreadIds = new Set(
      toStringArray(snapshotRow.bookmarked_thread_ids)
    );
    const unlockedAwardIds = new Set(
      toStringArray(snapshotRow.unlocked_award_ids)
    );

    const rawTopicRows = parseJsonArray<RawTopicProgressInput>(
      snapshotRow.topic_rows
    ).map((r) => ({
      categoryId: Number(r.categoryId),
      slug: String(r.slug),
      name: String(r.name),
      color: String(r.color ?? "blue"),
      acceptedSolutions: toNonNegativeInt(r.acceptedSolutions),
      threadsPosted: toNonNegativeInt(r.threadsPosted),
      bookmarkedCount: toNonNegativeInt(r.bookmarkedCount),
    }));

    const threadsPostedCount = rawTopicRows.reduce(
      (sum, row) => sum + row.threadsPosted,
      0
    );

    const summary: LearningSummaryStats = {
      totalSolvedThreads: solvedThreadIds.size,
      acceptedSolutionsCount: toNonNegativeInt(
        snapshotRow.accepted_solutions_count
      ),
      helpfulExplanationsCount: optionalCounts.helpfulExplanationsCount,
      badgesCount: unlockedAwardIds.size,
      bookmarksCount: bookmarkedThreadIds.size,
      joinedGroupsCount: optionalCounts.joinedGroupsCount,
      threadsPostedCount,
      totalEarnedPoints: toNonNegativeInt(snapshotRow.total_earned_points),
    };

    const topicProgress = computeTopicProgress(
      rawTopicRows,
      onboardingState.favoriteCategories
    );

    const activeCollections = computeActiveCollectionsProgress(
      sharedPools.collectionsPool,
      solvedThreadIds,
      bookmarkedThreadIds,
      MAX_LEARNING_COLLECTIONS
    );

    const unansweredCandidates = filterUnansweredCandidates(
      sharedPools.unansweredPool,
      userId,
      blockedUserIds,
      15
    );

    const activeCampaignCandidates = computeActiveCampaignCandidates(
      sharedPools.activeCampaignsPool,
      solvedThreadIds,
      unlockedAwardIds
    );

    const bookmarkedCandidates: BookmarkedUnsolvedCandidate[] = parseJsonArray<
      RawBookmarkedCandidateJson
    >(snapshotRow.bookmarked_candidates)
      .filter((item) => !blockedUserIds.has(String(item.authorId ?? "")))
      .slice(0, 4)
      .map((item) => ({
        id: String(item.id),
        title: String(item.title),
        bountyPoints: toNonNegativeInt(item.bountyPoints),
        replyCount: toNonNegativeInt(item.replyCount),
        bookmarkedAt: new Date(String(item.bookmarkedAt)).toISOString(),
        categorySlug: String(item.categorySlug),
        categoryName: String(item.categoryName),
      }));

    const nextSteps = buildLearningNextSteps({
      unansweredCandidates,
      activeCampaignCandidates,
      bookmarkedCandidates,
      topicProgress,
      favoriteCategories: onboardingState.favoriteCategories,
    });

    const hasAnyActivity =
      summary.totalSolvedThreads > 0 ||
      summary.helpfulExplanationsCount > 0 ||
      summary.bookmarksCount > 0 ||
      summary.joinedGroupsCount > 0 ||
      summary.threadsPostedCount > 0 ||
      summary.badgesCount > 0;

    return {
      displayName: String(snapshotRow.display_name ?? ""),
      favoriteCategories: onboardingState.favoriteCategories,
      summary,
      topicProgress,
      activeCollections,
      nextSteps,
      hasAnyActivity,
    };
  }
);

"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import {
  buildSafeActivitySummary,
  deleteActivitiesForReplies,
  deleteActivitiesForThread,
  recordActivity,
} from "@/lib/activity-service";
import { CACHE_TAGS, getStudyGroupCacheTag } from "@/lib/cache-tags";
import {
  sanitizeApproachLabel,
  validateExplanationVoteEligibility,
  validateMarkBestExplanation,
  validateTeacherNoteInput,
} from "@/lib/collaborative-rules";
import { getSql } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { isFeatureEnabled } from "@/lib/feature-flags";
import {
  acceptReplyTransaction,
  getCurrentUserProfile,
  getSiteSettings,
} from "@/lib/forum-service";
import { createNotification } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";
import { broadcastThreadEventFromServer } from "@/lib/realtime-broadcast";
import {
  extractMentionedNames,
  isChallengeBlindActive,
  normalizeThreadType,
  validateChallengeDeadline,
  validateReplyAuthorMutation,
  validateThreadAuthorMutation,
} from "@/lib/rules";
import { checkUserRateLimit } from "@/lib/safety-service";
import {
  deleteStorageImagesByUrls,
  validateOwnedStorageImageUrls,
} from "@/lib/storage-cleanup";
import type { ThreadType } from "@/lib/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function revalidateStudyGroupForThread(groupSlug: string | null | undefined) {
  if (!groupSlug) return;
  revalidateTag(CACHE_TAGS.studyGroupsList);
  revalidateTag(getStudyGroupCacheTag(groupSlug));
  revalidatePath("/groups");
  revalidatePath(`/groups/${groupSlug}`);
}

export async function createThreadAction(input: {
  title: string;
  categoryId: number;
  gradeTag: string;
  threadType?: ThreadType;
  challengeEndsAt?: string | null;
  bountyPoints?: number;
  groupId?: string | null;
  content: string;
  imageUrls: string[];
}): Promise<{ ok: boolean; threadId?: string; error?: string }> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu. Vui lòng thử lại sau.",
    };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Bạn cần đăng nhập để đăng câu hỏi." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`thread:${user.id}`, {
    maxRequests: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn đăng bài quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const title = input.title.trim();
  const content = input.content.trim();
  if (title.length < 8 || title.length > 200) {
    return { ok: false, error: "Tiêu đề bài toán cần từ 8 đến 200 ký tự." };
  }
  const imgCheck = validateOwnedStorageImageUrls({
    urls: input.imageUrls,
    ownerUserId: user.id,
    userRole: user.role,
    folder: "threads",
    maxCount: 6,
  });
  if (!imgCheck.ok) {
    return { ok: false, error: imgCheck.error };
  }
  const safeImageUrls = imgCheck.urls;

  if (content.length < 10 && safeImageUrls.length === 0) {
    return {
      ok: false,
      error: "Vui lòng nhập nội dung đề bài hoặc đính kèm ít nhất 1 ảnh đề bài.",
    };
  }

  const threadType = normalizeThreadType(input.threadType);
  let challengeEndsAtIso: string | null = null;
  if (threadType === "challenge") {
    if (user.role !== "admin") {
      return {
        ok: false,
        error: "Chỉ Quản trị viên mới có quyền tạo bài Thử thách Tuần.",
      };
    }
    const deadlineCheck = validateChallengeDeadline(input.challengeEndsAt);
    if (!deadlineCheck.ok) {
      return { ok: false, error: deadlineCheck.error };
    }
    challengeEndsAtIso = deadlineCheck.iso;
  }

  if (isFeatureEnabled("communitySafety") && user.role !== "admin") {
    const dbRate = await checkUserRateLimit(user.id, "thread");
    if (!dbRate.allowed) {
      return {
        ok: false,
        error:
          dbRate.error ||
          "Bạn đã đạt giới hạn đăng tối đa 5 bài viết mỗi giờ. Vui lòng thử lại sau.",
      };
    }
  }

  try {
    const settings = await getSiteSettings();
    const sql = getSql();

    let validatedGroupId: string | null = null;
    let validatedGroupSlug: string | null = null;
    let validatedGroupIsPublic = false;
    const rawGroupId =
      typeof input.groupId === "string" ? input.groupId.trim() : "";
    if (rawGroupId) {
      if (!isFeatureEnabled("studyGroups")) {
        return {
          ok: false,
          error: "Tính năng Nhóm học tập hiện đang tạm tắt.",
        };
      }
      if (!UUID_REGEX.test(rawGroupId)) {
        return { ok: false, error: "Mã nhóm học tập không hợp lệ." };
      }
      const groupRows = await sql`
        SELECT id, slug, is_public, is_archived
        FROM public.study_groups
        WHERE id = ${rawGroupId}::uuid
        LIMIT 1
      `;
      if (groupRows.length === 0) {
        return { ok: false, error: "Không tìm thấy nhóm học tập được chọn." };
      }
      if (Boolean(groupRows[0].is_archived)) {
        return {
          ok: false,
          error: "Nhóm học tập này đã lưu trữ, không thể đăng bài mới.",
        };
      }
      if (user.role !== "admin") {
        const memberRows = await sql`
          SELECT 1
          FROM public.study_group_members
          WHERE group_id = ${rawGroupId}::uuid AND user_id = ${user.id}::uuid
          LIMIT 1
        `;
        if (memberRows.length === 0) {
          return {
            ok: false,
            error:
              "Bạn cần tham gia nhóm học tập này trước khi đăng bài trong nhóm.",
          };
        }
      }
      validatedGroupId = String(groupRows[0].id);
      validatedGroupSlug = String(groupRows[0].slug);
      validatedGroupIsPublic = Boolean(groupRows[0].is_public);
    }

    let initialBounty = 0;
    if (threadType === "question") {
      initialBounty = settings.defaultSolvedPoints;
    } else if (threadType === "challenge") {
      const requested = Math.floor(
        Number(input.bountyPoints ?? Math.max(20, settings.defaultSolvedPoints * 2))
      );
      if (!Number.isFinite(requested) || requested < 1 || requested > 1000) {
        return {
          ok: false,
          error: "Điểm thưởng Thử thách Tuần phải từ 1 đến 1000.",
        };
      }
      initialBounty = requested;
    }

    const rows = await sql`
      INSERT INTO public.threads (
        author_id,
        category_id,
        title,
        content,
        image_urls,
        grade_tag,
        thread_type,
        challenge_ends_at,
        bounty_points,
        group_id
      )
      VALUES (
        ${user.id},
        ${input.categoryId},
        ${title},
        ${content || "(Xem nội dung trong hình ảnh đính kèm)"},
        ${sql.array(safeImageUrls)},
        ${input.gradeTag.trim() || "Chung"},
        ${threadType},
        ${challengeEndsAtIso}::timestamptz,
        ${initialBounty},
        ${validatedGroupId}::uuid
      )
      RETURNING
        id,
        (SELECT slug FROM public.categories WHERE id = category_id) AS category_slug
    `;

    const threadId = String(rows[0].id);
    const categorySlug = rows[0].category_slug
      ? String(rows[0].category_slug)
      : null;

    if (validatedGroupId) {
      await sql`
        UPDATE public.study_groups
        SET updated_at = NOW()
        WHERE id = ${validatedGroupId}
      `;
    }

    await recordActivity({
      actorId: user.id,
      eventType: "new_question",
      targetType: "thread",
      targetId: threadId,
      title,
      summary: buildSafeActivitySummary(content, { isBlindSubmission: false }),
      href: `/threads/${threadId}`,
      categorySlug,
      metadata: {
        threadType,
        gradeTag: input.gradeTag.trim() || "Chung",
        bountyPoints: initialBounty,
        ...(validatedGroupIsPublic && validatedGroupSlug
          ? { groupSlug: validatedGroupSlug }
          : {}),
      },
    });

    revalidateTag(CACHE_TAGS.threads);
    revalidateTag(CACHE_TAGS.activities);
    if (validatedGroupId) {
      revalidateStudyGroupForThread(validatedGroupSlug);
    }
    revalidatePath("/");
    revalidatePath("/activity");
    revalidatePath("/admin");
    return { ok: true, threadId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể tạo bài đăng.",
    };
  }
}

export async function createReplyAction(input: {
  threadId: string;
  content: string;
  imageUrls: string[];
  parentReplyId?: string | null;
  approachLabel?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu. Vui lòng thử lại sau.",
    };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Bạn cần đăng nhập để gửi lời giải." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`reply:${user.id}`, {
    maxRequests: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn gửi bình luận quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const imgCheck = validateOwnedStorageImageUrls({
    urls: input.imageUrls,
    ownerUserId: user.id,
    userRole: user.role,
    folder: "threads",
    maxCount: 6,
  });
  if (!imgCheck.ok) {
    return { ok: false, error: imgCheck.error };
  }
  const safeImageUrls = imgCheck.urls;

  const content = input.content.trim();
  if (content.length < 3 && safeImageUrls.length === 0) {
    return {
      ok: false,
      error: "Vui lòng nhập lời giải hoặc đính kèm ảnh chụp bài giải.",
    };
  }

  if (isFeatureEnabled("communitySafety") && user.role !== "admin") {
    const dbRate = await checkUserRateLimit(user.id, "reply");
    if (!dbRate.allowed) {
      return {
        ok: false,
        error:
          dbRate.error ||
          "Bạn đã đạt giới hạn gửi tối đa 20 bình luận mỗi giờ. Vui lòng thử lại sau.",
      };
    }
  }

  try {
    const sql = getSql();
    const threadMeta = await sql.begin(async (tx) => {
      const threads = await tx`
        SELECT t.status, t.author_id, t.title, t.thread_type, t.challenge_ends_at,
               c.slug AS category_slug,
               sg.slug AS group_slug
        FROM public.threads t
        LEFT JOIN public.categories c ON c.id = t.category_id
        LEFT JOIN public.study_groups sg ON sg.id = t.group_id
        WHERE t.id = ${input.threadId}
        FOR UPDATE OF t
      `;
      if (threads.length === 0) {
        throw new Error("Không tìm thấy bài toán.");
      }
      if (threads[0].status === "closed") {
        throw new Error("Chủ đề này đã đóng thảo luận.");
      }

      const threadType = normalizeThreadType(threads[0].thread_type);
      const challengeEndsAt = threads[0].challenge_ends_at
        ? new Date(String(threads[0].challenge_ends_at)).toISOString()
        : null;
      const blindActive = isChallengeBlindActive(
        threadType,
        String(threads[0].status) as "open" | "solved" | "closed",
        challengeEndsAt
      );

      let resolvedParentId: string | null = null;
      let parentAuthorId: string | null = null;

      if (input.parentReplyId && input.parentReplyId.trim()) {
        const parentRows = await tx`
          SELECT r.id, r.parent_reply_id, r.author_id, p.role AS author_role
          FROM public.replies r
          JOIN public.profiles p ON p.id = r.author_id
          WHERE r.id = ${input.parentReplyId.trim()}
            AND r.thread_id = ${input.threadId}
          LIMIT 1
        `;
        if (parentRows.length === 0) {
          throw new Error("Không tìm thấy bình luận gốc để trả lời.");
        }
        const pRow = parentRows[0];
        if (
          blindActive &&
          user.role !== "admin" &&
          String(threads[0].author_id) !== user.id &&
          String(pRow.author_id) !== user.id &&
          pRow.author_role !== "admin" &&
          String(pRow.author_id) !== String(threads[0].author_id)
        ) {
          throw new Error("Không thể trả lời bài nộp đang ẩn trong thời gian thử thách.");
        }
        // Ép tối đa 1 cấp lồng để giao diện thảo luận luôn gọn gàng
        resolvedParentId = pRow.parent_reply_id
          ? String(pRow.parent_reply_id)
          : String(pRow.id);
        parentAuthorId = String(pRow.author_id);
      }

      const isArticleThread =
        threadType === "news" || threadType === "research";
      const sanitizedApproach =
        isFeatureEnabled("collaborativeSolving") &&
        !isArticleThread &&
        resolvedParentId === null
          ? sanitizeApproachLabel(input.approachLabel)
          : "";

      const insertedReply = await tx`
        INSERT INTO public.replies (
          thread_id,
          author_id,
          parent_reply_id,
          content,
          image_urls,
          approach_label
        )
        VALUES (
          ${input.threadId},
          ${user.id},
          ${resolvedParentId}::uuid,
          ${content || "(Xem lời giải chi tiết trong hình ảnh đính kèm)"},
          ${sql.array(safeImageUrls)},
          ${sanitizedApproach}
        )
        RETURNING id
      `;

      await tx`
        UPDATE public.threads
        SET reply_count = reply_count + 1, updated_at = NOW()
        WHERE id = ${input.threadId}
      `;

      return {
        replyId: String(insertedReply[0].id),
        authorId: String(threads[0].author_id),
        title: String(threads[0].title),
        threadType,
        categorySlug: threads[0].category_slug
          ? String(threads[0].category_slug)
          : null,
        groupSlug: threads[0].group_slug ? String(threads[0].group_slug) : null,
        parentAuthorId,
        blindActive,
      };
    });

    await recordActivity({
      actorId: user.id,
      eventType: "new_solution",
      targetType: "reply",
      targetId: threadMeta.replyId,
      title: threadMeta.title,
      summary: buildSafeActivitySummary(content, {
        isBlindSubmission: threadMeta.blindActive,
      }),
      href: `/threads/${input.threadId}`,
      categorySlug: threadMeta.categorySlug,
      metadata: {
        threadId: input.threadId,
        threadType: threadMeta.threadType,
        isBlindSubmission: threadMeta.blindActive,
      },
    });

    after(async () => {
      const notified = new Set<string>([user.id]);
      const tasks: Promise<unknown>[] = [];

      if (threadMeta.authorId && !notified.has(threadMeta.authorId)) {
        notified.add(threadMeta.authorId);
        tasks.push(
          createNotification({
            userId: threadMeta.authorId,
            type: "new_reply",
            title: `${user.displayName} vừa bình luận bài viết của bạn`,
            body: threadMeta.title.slice(0, 120),
            href: `/threads/${input.threadId}`,
          })
        );
      }

      if (
        threadMeta.parentAuthorId &&
        !notified.has(threadMeta.parentAuthorId)
      ) {
        notified.add(threadMeta.parentAuthorId);
        tasks.push(
          createNotification({
            userId: threadMeta.parentAuthorId,
            type: "reply_mention",
            title: `${user.displayName} vừa trả lời bình luận của bạn`,
            body: threadMeta.title.slice(0, 120),
            href: `/threads/${input.threadId}`,
          })
        );
      }

      // Gửi thông báo cho người được nhắc tên (@[Tên] hoặc @token) khi không ở chế độ ẩn bài thử thách
      if (!threadMeta.blindActive) {
        const mentionedNames = extractMentionedNames(content);
        if (mentionedNames.length > 0) {
          try {
            const lowerNames = mentionedNames.map((n) => n.toLowerCase());
            const matchedProfiles = await sql`
              SELECT id FROM public.profiles
              WHERE is_banned = FALSE
                AND (
                  LOWER(display_name) = ANY(${sql.array(lowerNames)})
                  OR LOWER(nickname) = ANY(${sql.array(lowerNames)})
                )
              LIMIT 5
            `;
            for (const row of matchedProfiles) {
              const targetId = String(row.id);
              if (!notified.has(targetId)) {
                notified.add(targetId);
                tasks.push(
                  createNotification({
                    userId: targetId,
                    type: "reply_mention",
                    title: `${user.displayName} vừa nhắc tên bạn trong thảo luận`,
                    body: threadMeta.title.slice(0, 120),
                    href: `/threads/${input.threadId}`,
                  })
                );
              }
            }
          } catch {
            // best-effort mention notification
          }
        }
      }

      tasks.push(
        broadcastThreadEventFromServer({
          threadId: input.threadId,
          kind: "new_reply",
          senderId: user.id,
          senderName: user.displayName,
        })
      );

      await Promise.all(tasks);
    });
    revalidateTag(CACHE_TAGS.threads);
    revalidateTag(CACHE_TAGS.activities);
    revalidateStudyGroupForThread(threadMeta.groupSlug);
    revalidatePath("/");
    revalidatePath("/activity");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể gửi lời giải.",
    };
  }
}

export async function acceptReplyAction(
  threadId: string,
  replyId: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để chọn lời giải đúng." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  try {
    const res = await acceptReplyTransaction({
      caller: user,
      threadId,
      replyId,
    });

    await Promise.all([
      recordActivity({
        actorId: res.solverId,
        eventType: "accepted_solution",
        targetType: "reply",
        targetId: replyId,
        title: res.threadTitle,
        summary: `Lời giải được chọn đúng (+${res.awardedPoints} điểm).`,
        href: `/threads/${threadId}`,
        categorySlug: res.categorySlug,
        metadata: {
          threadId,
          awardedPoints: res.awardedPoints,
        },
      }),
      ...res.unlockedAwards.map((aw) =>
        recordActivity({
          actorId: res.solverId,
          eventType: "badge_earned",
          targetType: "award",
          targetId: aw.awardId,
          title: aw.badgeName,
          summary: `${aw.awardTitle} — ${aw.campaignTitle}${aw.bonusPoints > 0 ? ` (+${aw.bonusPoints}đ)` : ""}`,
          href: `/campaigns/${aw.campaignSlug}`,
          metadata: {
            campaignId: aw.campaignId,
            campaignSlug: aw.campaignSlug,
            campaignTitle: aw.campaignTitle,
            awardTitle: aw.awardTitle,
            bonusPoints: aw.bonusPoints,
          },
        })
      ),
    ]);

    after(async () => {
      await Promise.all([
        broadcastThreadEventFromServer({
          threadId,
          kind: "answer_accepted",
          senderId: user.id,
          senderName: user.displayName,
        }),
        createNotification({
          userId: res.solverId,
          type: "answer_accepted",
          title: `Lời giải của bạn được chọn đúng (+${res.awardedPoints} điểm)`,
          body: res.threadTitle.slice(0, 120),
          href: `/threads/${threadId}`,
        }),
        ...res.unlockedAwards.map((aw) =>
          createNotification({
            userId: res.solverId,
            type: "campaign_award",
            title: `Mở khóa Huy hiệu "${aw.badgeName}"${aw.bonusPoints > 0 ? ` (+${aw.bonusPoints}đ)` : ""}!`,
            body: `${aw.awardTitle} — ${aw.campaignTitle}${aw.rewardName ? ` · Quà tặng: ${aw.rewardName}` : ""}`,
            href: `/campaigns/${aw.campaignSlug}`,
          })
        ),
      ]);
    });
    revalidateTag(CACHE_TAGS.threads);
    revalidateTag(CACHE_TAGS.leaderboard);
    revalidateTag(CACHE_TAGS.activities);
    revalidateStudyGroupForThread(res.groupSlug);
    if (res.unlockedAwards.length > 0) {
      revalidateTag(CACHE_TAGS.campaigns);
      revalidatePath("/campaigns");
      revalidatePath("/badges");
      revalidatePath("/campaigns/[slug]", "page");
      revalidatePath("/profile");
      revalidatePath(`/members/${res.solverId}`);
    }
    revalidatePath(`/threads/${threadId}`);
    revalidatePath("/");
    revalidatePath("/activity");
    revalidatePath("/leaderboard");
    const badgeSuffix =
      res.unlockedAwards.length > 0
        ? ` Đồng thời mở khóa Huy hiệu: ${res.unlockedAwards.map((a) => `"${a.badgeName}"`).join(", ")}!`
        : "";
    return {
      ok: true,
      message: `Đã chọn lời giải đúng! Hệ thống đã tự động cộng +${res.awardedPoints} điểm cho ${res.solverName}.${badgeSuffix}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi khi xác nhận lời giải đúng.",
    };
  }
}

export async function toggleUpvoteReplyAction(
  threadId: string,
  replyId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }

  if (!UUID_REGEX.test(threadId) || !UUID_REGEX.test(replyId)) {
    return { ok: false, error: "Mã chủ đề hoặc bình luận không hợp lệ." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để bấm cảm ơn lời giải." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`upvote:${user.id}`, {
    maxRequests: 60,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  try {
    const sql = getSql();
    await sql.begin(async (tx) => {
      const removed = await tx`
        DELETE FROM public.reply_upvotes
        WHERE reply_id = ${replyId} AND user_id = ${user.id}
        RETURNING reply_id
      `;

      if (removed.length > 0) {
        await tx`
          UPDATE public.replies
          SET upvotes_count = GREATEST(0, upvotes_count - 1)
          WHERE id = ${replyId}
        `;
      } else {
        const inserted = await tx`
          INSERT INTO public.reply_upvotes (reply_id, user_id)
          VALUES (${replyId}, ${user.id})
          ON CONFLICT (reply_id, user_id) DO NOTHING
          RETURNING reply_id
        `;
        if (inserted.length > 0) {
          await tx`
            UPDATE public.replies
            SET upvotes_count = upvotes_count + 1
            WHERE id = ${replyId}
          `;
        }
      }
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể cập nhật lượt cảm ơn.",
    };
  }
}

export async function updateThreadAction(input: {
  threadId: string;
  title: string;
  gradeTag: string;
  content: string;
  imageUrls: string[];
}): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu." };
  }
  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để chỉnh sửa bài viết." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`thread:${user.id}`, {
    maxRequests: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn đăng bài quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const title = input.title.trim();
  const content = input.content.trim();
  if (title.length < 8 || title.length > 200) {
    return { ok: false, error: "Tiêu đề bài viết cần từ 8 đến 200 ký tự." };
  }
  if (content.length < 10 && input.imageUrls.length === 0) {
    return {
      ok: false,
      error: "Vui lòng nhập nội dung hoặc đính kèm ít nhất 1 hình ảnh.",
    };
  }
  if (input.imageUrls.length > 6) {
    return { ok: false, error: "Mỗi bài đăng tối đa 6 hình ảnh." };
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT t.author_id, t.status, t.accepted_reply_id, t.image_urls, sg.slug AS group_slug
      FROM public.threads t
      LEFT JOIN public.study_groups sg ON sg.id = t.group_id
      WHERE t.id = ${input.threadId}
      LIMIT 1
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy bài viết." };
    }
    const row = rows[0];
    const check = validateThreadAuthorMutation({
      callerId: user.id,
      callerRole: user.role,
      threadAuthorId: String(row.author_id),
      threadStatus: String(row.status) as "open" | "solved" | "closed",
      acceptedReplyId: row.accepted_reply_id
        ? String(row.accepted_reply_id)
        : null,
      action: "edit",
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const existingUrls = Array.isArray(row.image_urls)
      ? (row.image_urls as string[])
      : [];
    const imgCheck = validateOwnedStorageImageUrls({
      urls: input.imageUrls,
      ownerUserId: user.id,
      userRole: user.role,
      folder: "threads",
      existingAllowedUrls: existingUrls,
      maxCount: 6,
    });
    if (!imgCheck.ok) {
      return { ok: false, error: imgCheck.error };
    }

    await sql`
      UPDATE public.threads
      SET
        title = ${title},
        grade_tag = ${input.gradeTag.trim().slice(0, 30) || "Chung"},
        content = ${content || "(Xem nội dung trong hình ảnh đính kèm)"},
        image_urls = ${sql.array(imgCheck.urls)},
        updated_at = NOW()
      WHERE id = ${input.threadId}
    `;

    revalidateTag(CACHE_TAGS.threads);
    revalidateStudyGroupForThread(row.group_slug ? String(row.group_slug) : null);
    revalidatePath(`/threads/${input.threadId}`);
    revalidatePath("/");
    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể cập nhật bài viết.",
    };
  }
}

export async function deleteOwnThreadAction(
  threadId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu." };
  }
  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để xóa bài viết." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT t.author_id, t.status, t.accepted_reply_id, sg.slug AS group_slug
      FROM public.threads t
      LEFT JOIN public.study_groups sg ON sg.id = t.group_id
      WHERE t.id = ${threadId}
      LIMIT 1
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy bài viết." };
    }
    const row = rows[0];
    const check = validateThreadAuthorMutation({
      callerId: user.id,
      callerRole: user.role,
      threadAuthorId: String(row.author_id),
      threadStatus: String(row.status) as "open" | "solved" | "closed",
      acceptedReplyId: row.accepted_reply_id
        ? String(row.accepted_reply_id)
        : null,
      action: "delete",
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const [tRows, rRows] = await Promise.all([
      sql`SELECT image_urls FROM public.threads WHERE id = ${threadId}`,
      sql`SELECT id, image_urls FROM public.replies WHERE thread_id = ${threadId}`,
    ]);
    const deletedReplyIds = rRows.map((item) => String(item.id));
    const orphanUrls: string[] = [];
    for (const item of [...tRows, ...rRows]) {
      if (Array.isArray(item.image_urls)) {
        orphanUrls.push(...(item.image_urls as string[]));
      }
    }

    await sql`DELETE FROM public.threads WHERE id = ${threadId}`;
    await deleteActivitiesForThread(threadId, deletedReplyIds);
    after(async () => {
      await deleteStorageImagesByUrls(
        orphanUrls,
        user.role === "admin"
          ? undefined
          : { ownerUserId: user.id, folder: "threads" }
      );
    });

    revalidateTag(CACHE_TAGS.threads);
    revalidateTag(CACHE_TAGS.activities);
    revalidateStudyGroupForThread(row.group_slug ? String(row.group_slug) : null);
    revalidatePath("/");
    revalidatePath("/activity");
    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể xóa bài viết.",
    };
  }
}

export async function updateReplyAction(input: {
  replyId: string;
  content: string;
  imageUrls: string[];
}): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu." };
  }
  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để chỉnh sửa bình luận." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`reply:${user.id}`, {
    maxRequests: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn gửi bình luận quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const content = input.content.trim();
  if (content.length < 3 && input.imageUrls.length === 0) {
    return {
      ok: false,
      error: "Vui lòng nhập nội dung hoặc đính kèm ảnh chụp bài giải.",
    };
  }
  if (input.imageUrls.length > 6) {
    return { ok: false, error: "Mỗi bình luận đính kèm tối đa 6 hình ảnh." };
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT r.id, r.thread_id, r.author_id, r.is_accepted, r.image_urls, t.status AS thread_status
      FROM public.replies r
      JOIN public.threads t ON t.id = r.thread_id
      WHERE r.id = ${input.replyId}
      LIMIT 1
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy bình luận." };
    }
    const row = rows[0];
    const check = validateReplyAuthorMutation({
      callerId: user.id,
      callerRole: user.role,
      replyAuthorId: String(row.author_id),
      isAccepted: Boolean(row.is_accepted),
      threadStatus: String(row.thread_status) as "open" | "solved" | "closed",
    });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const existingUrls = Array.isArray(row.image_urls)
      ? (row.image_urls as string[])
      : [];
    const imgCheck = validateOwnedStorageImageUrls({
      urls: input.imageUrls,
      ownerUserId: user.id,
      userRole: user.role,
      folder: "threads",
      existingAllowedUrls: existingUrls,
      maxCount: 6,
    });
    if (!imgCheck.ok) {
      return { ok: false, error: imgCheck.error };
    }

    await sql`
      UPDATE public.replies
      SET
        content = ${content || "(Xem lời giải chi tiết trong hình ảnh đính kèm)"},
        image_urls = ${sql.array(imgCheck.urls)},
        updated_at = NOW()
      WHERE id = ${input.replyId}
    `;

    const threadId = String(row.thread_id);
    after(async () => {
      await broadcastThreadEventFromServer({
        threadId,
        kind: "moderated",
        senderId: user.id,
        senderName: user.displayName,
      });
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể cập nhật bình luận.",
    };
  }
}

export async function deleteOwnReplyAction(
  replyId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Hệ thống đang bảo trì kết nối cơ sở dữ liệu." };
  }
  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để xóa bình luận." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  try {
    const sql = getSql();
    const deleted = await sql.begin(async (tx) => {
      const rows = await tx`
        SELECT r.id, r.thread_id, r.author_id, r.is_accepted, r.image_urls,
               t.status AS thread_status, sg.slug AS group_slug
        FROM public.replies r
        JOIN public.threads t ON t.id = r.thread_id
        LEFT JOIN public.study_groups sg ON sg.id = t.group_id
        WHERE r.id = ${replyId}
        FOR UPDATE OF r, t
      `;
      if (rows.length === 0) {
        throw new Error("Không tìm thấy bình luận.");
      }
      const row = rows[0];
      const check = validateReplyAuthorMutation({
        callerId: user.id,
        callerRole: user.role,
        replyAuthorId: String(row.author_id),
        isAccepted: Boolean(row.is_accepted),
        threadStatus: String(row.thread_status) as "open" | "solved" | "closed",
      });
      if (!check.ok) {
        throw new Error(check.error);
      }

      const childRows = await tx`
        SELECT id, author_id, is_accepted, image_urls
        FROM public.replies
        WHERE parent_reply_id = ${replyId}
        FOR UPDATE
      `;
      if (
        user.role !== "admin" &&
        childRows.some(
          (c) => String(c.author_id) !== user.id || Boolean(c.is_accepted)
        )
      ) {
        throw new Error(
          "Không thể xóa bình luận này vì đã có thành viên khác phản hồi bên dưới."
        );
      }

      const orphanUrls: string[] = Array.isArray(row.image_urls)
        ? [...(row.image_urls as string[])]
        : [];
      for (const c of childRows) {
        if (Array.isArray(c.image_urls)) {
          orphanUrls.push(...(c.image_urls as string[]));
        }
      }

      await tx`DELETE FROM public.replies WHERE id = ${replyId}`;
      await tx`
        UPDATE public.threads
        SET reply_count = (SELECT COUNT(*)::int FROM public.replies WHERE thread_id = ${row.thread_id})
        WHERE id = ${row.thread_id}
      `;
      return {
        threadId: String(row.thread_id),
        groupSlug: row.group_slug ? String(row.group_slug) : null,
        deletedReplyIds: [replyId, ...childRows.map((c) => String(c.id))],
        imageUrls: orphanUrls,
      };
    });

    await deleteActivitiesForReplies(deleted.deletedReplyIds);

    after(async () => {
      await Promise.all([
        deleteStorageImagesByUrls(
          deleted.imageUrls,
          user.role === "admin"
            ? undefined
            : { ownerUserId: user.id, folder: "threads" }
        ),
        broadcastThreadEventFromServer({
          threadId: deleted.threadId,
          kind: "moderated",
          senderId: user.id,
          senderName: user.displayName,
        }),
      ]);
    });
    revalidateTag(CACHE_TAGS.threads);
    revalidateTag(CACHE_TAGS.activities);
    revalidateStudyGroupForThread(deleted.groupSlug);
    revalidatePath("/");
    revalidatePath("/activity");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể xóa bình luận.",
    };
  }
}

export async function toggleBestExplanationVoteAction(
  replyId: string
): Promise<{
  ok: boolean;
  voted?: boolean;
  explanationVotesCount?: number;
  error?: string;
}> {
  if (!isFeatureEnabled("collaborativeSolving")) {
    return { ok: false, error: "Tính năng giải bài cộng tác hiện đang tạm tắt." };
  }
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }
  if (!UUID_REGEX.test(replyId)) {
    return { ok: false, error: "Mã bình luận không hợp lệ." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để bình chọn Lời giải dễ hiểu." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`expvote:${user.id}`, {
    maxRequests: 60,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  try {
    const sql = getSql();
    const safetyEnabled = isFeatureEnabled("communitySafety");
    const rows = await sql`
      SELECT
        r.id,
        r.thread_id,
        r.author_id,
        r.parent_reply_id,
        p.role AS author_role,
        t.author_id AS thread_author_id,
        t.thread_type,
        t.status AS thread_status,
        t.challenge_ends_at,
        pr.author_id AS parent_author_id,
        pp.role AS parent_author_role,
        (
          ${safetyEnabled}::boolean = TRUE
          AND EXISTS (
            SELECT 1
            FROM public.user_blocks ub
            WHERE (ub.blocker_id = ${user.id}::uuid AND ub.blocked_id = r.author_id)
               OR (ub.blocker_id = r.author_id AND ub.blocked_id = ${user.id}::uuid AND ub.mode = 'block')
          )
        ) AS is_blocked_or_muted
      FROM public.replies r
      JOIN public.profiles p ON p.id = r.author_id
      JOIN public.threads t ON t.id = r.thread_id
      LEFT JOIN public.replies pr ON pr.id = r.parent_reply_id
      LEFT JOIN public.profiles pp ON pp.id = pr.author_id
      WHERE r.id = ${replyId}::uuid
      LIMIT 1
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy bình luận này." };
    }

    const row = rows[0];
    const threadId = String(row.thread_id);
    const threadType = normalizeThreadType(row.thread_type);
    const threadStatus =
      (row.thread_status as "open" | "solved" | "closed") ?? "open";
    const challengeEndsAt = row.challenge_ends_at
      ? new Date(String(row.challenge_ends_at)).toISOString()
      : null;
    const blindActive = isChallengeBlindActive(
      threadType,
      threadStatus,
      challengeEndsAt
    );

    const eligibility = validateExplanationVoteEligibility({
      viewerId: user.id,
      viewerRole: user.role,
      viewerBanned: user.isBanned,
      replyAuthorId: String(row.author_id),
      replyAuthorRole: row.author_role === "admin" ? "admin" : "student",
      threadAuthorId: String(row.thread_author_id),
      isBlindActive: blindActive,
      parentReplyId: row.parent_reply_id ? String(row.parent_reply_id) : null,
      parentAuthorId: row.parent_author_id
        ? String(row.parent_author_id)
        : null,
      parentAuthorRole:
        row.parent_author_role === "admin"
          ? "admin"
          : row.parent_author_role === "student"
            ? "student"
            : null,
      isAuthorBlockedOrMuted: Boolean(row.is_blocked_or_muted),
    });

    if (!eligibility.ok) {
      return { ok: false, error: eligibility.error };
    }

    if (threadType === "news" || threadType === "research") {
      return {
        ok: false,
        error: "Bình chọn Lời giải dễ hiểu chỉ áp dụng cho bài toán và thử thách.",
      };
    }

    // Gộp DELETE / INSERT + UPDATE bộ đếm vào 1 câu CTE nguyên tử duy nhất (không giữ FOR UPDATE qua nhiều round-trip)
    const toggledRows = await sql`
      WITH deleted AS (
        DELETE FROM public.reply_explanation_votes
        WHERE reply_id = ${replyId}::uuid AND user_id = ${user.id}::uuid
        RETURNING reply_id
      ),
      inserted AS (
        INSERT INTO public.reply_explanation_votes (reply_id, user_id)
        SELECT ${replyId}::uuid, ${user.id}::uuid
        WHERE NOT EXISTS (SELECT 1 FROM deleted)
        ON CONFLICT (reply_id, user_id) DO NOTHING
        RETURNING reply_id
      ),
      delta AS (
        SELECT
          CASE
            WHEN EXISTS (SELECT 1 FROM deleted) THEN -1
            WHEN EXISTS (SELECT 1 FROM inserted) THEN 1
            ELSE 0
          END AS diff,
          NOT EXISTS (SELECT 1 FROM deleted) AS voted
      ),
      updated AS (
        UPDATE public.replies r
        SET explanation_votes_count = GREATEST(0, r.explanation_votes_count + d.diff)
        FROM delta d
        WHERE r.id = ${replyId}::uuid
        RETURNING r.explanation_votes_count
      )
      SELECT u.explanation_votes_count, d.voted
      FROM updated u
      CROSS JOIN delta d
    `;

    if (toggledRows.length === 0) {
      return { ok: false, error: "Không tìm thấy bình luận này." };
    }

    const voted = Boolean(toggledRows[0].voted);
    const explanationVotesCount = Number(
      toggledRows[0].explanation_votes_count ?? 0
    );

    after(async () => {
      await broadcastThreadEventFromServer({
        threadId,
        kind: "upvote_changed",
        senderId: user.id,
        senderName: user.displayName,
        patch: {
          replyId,
          explanationVotesCount,
        },
      });
    });

    return {
      ok: true,
      voted,
      explanationVotesCount,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể cập nhật bình chọn Lời giải dễ hiểu.",
    };
  }
}

export async function markBestExplanationAction(
  replyId: string,
  value: boolean
): Promise<{ ok: boolean; isBestExplanation?: boolean; error?: string }> {
  if (!isFeatureEnabled("collaborativeSolving")) {
    return { ok: false, error: "Tính năng giải bài cộng tác hiện đang tạm tắt." };
  }
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }
  if (!UUID_REGEX.test(replyId)) {
    return { ok: false, error: "Mã bình luận không hợp lệ." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return {
      ok: false,
      error: "Vui lòng đăng nhập để đánh dấu Lời giải dễ hiểu nhất.",
    };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`bestexp:${user.id}`, {
    maxRequests: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const nextValue = Boolean(value);

  try {
    const sql = getSql();
    const result = await sql.begin(async (tx) => {
      const rows = await tx`
        SELECT
          r.id,
          r.thread_id,
          r.author_id,
          r.parent_reply_id,
          p.role AS author_role,
          t.author_id AS thread_author_id,
          t.thread_type,
          t.status AS thread_status,
          t.challenge_ends_at,
          pr.author_id AS parent_author_id,
          pp.role AS parent_author_role
        FROM public.replies r
        JOIN public.profiles p ON p.id = r.author_id
        JOIN public.threads t ON t.id = r.thread_id
        LEFT JOIN public.replies pr ON pr.id = r.parent_reply_id
        LEFT JOIN public.profiles pp ON pp.id = pr.author_id
        WHERE r.id = ${replyId}::uuid
        FOR UPDATE OF t
      `;
      if (rows.length === 0) {
        return { ok: false as const, error: "Không tìm thấy bình luận này." };
      }

      const row = rows[0];
      const threadId = String(row.thread_id);
      const threadType = normalizeThreadType(row.thread_type);
      const threadStatus =
        (row.thread_status as "open" | "solved" | "closed") ?? "open";
      const challengeEndsAt = row.challenge_ends_at
        ? new Date(String(row.challenge_ends_at)).toISOString()
        : null;
      const blindActive = isChallengeBlindActive(
        threadType,
        threadStatus,
        challengeEndsAt
      );

      const check = validateMarkBestExplanation({
        callerId: user.id,
        callerRole: user.role,
        callerBanned: user.isBanned,
        threadAuthorId: String(row.thread_author_id),
        threadStatus,
        isBlindActive: blindActive,
        replyAuthorId: String(row.author_id),
        replyAuthorRole: row.author_role === "admin" ? "admin" : "student",
        parentReplyId: row.parent_reply_id ? String(row.parent_reply_id) : null,
        parentAuthorId: row.parent_author_id
          ? String(row.parent_author_id)
          : null,
        parentAuthorRole:
          row.parent_author_role === "admin"
            ? "admin"
            : row.parent_author_role === "student"
              ? "student"
              : null,
        value: nextValue,
      });

      if (!check.ok) {
        return { ok: false as const, error: check.error };
      }

      if (threadType === "news" || threadType === "research") {
        return {
          ok: false as const,
          error:
            "Đánh dấu Lời giải dễ hiểu nhất chỉ áp dụng cho bài toán và thử thách.",
        };
      }

      if (nextValue) {
        await tx`
          UPDATE public.replies
          SET is_best_explanation = FALSE
          WHERE thread_id = ${threadId}::uuid
            AND is_best_explanation = TRUE
            AND id <> ${replyId}::uuid
        `;
      }

      await tx`
        UPDATE public.replies
        SET is_best_explanation = ${nextValue}
        WHERE id = ${replyId}::uuid
      `;

      return { ok: true as const, threadId };
    });

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    after(async () => {
      await broadcastThreadEventFromServer({
        threadId: result.threadId,
        kind: "moderated",
        senderId: user.id,
        senderName: user.displayName,
        patch: {
          replyId,
          isBestExplanation: nextValue,
        },
      });
    });
    revalidateTag(CACHE_TAGS.threadDetail);

    return { ok: true, isBestExplanation: nextValue };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể cập nhật Lời giải dễ hiểu nhất.",
    };
  }
}

export async function saveTeacherNoteAction(
  replyId: string,
  note: string
): Promise<{
  ok: boolean;
  teacherNote?: string;
  teacherNoteByName?: string | null;
  teacherNoteAt?: string | null;
  error?: string;
}> {
  if (!isFeatureEnabled("collaborativeSolving")) {
    return { ok: false, error: "Tính năng giải bài cộng tác hiện đang tạm tắt." };
  }
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }
  if (!UUID_REGEX.test(replyId)) {
    return { ok: false, error: "Mã bình luận không hợp lệ." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để thực hiện thao tác này." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }
  if (user.role !== "admin") {
    return {
      ok: false,
      error: "Chỉ Quản trị viên / Giáo viên mới có quyền thêm nhận xét lời giải.",
    };
  }

  const rate = checkRateLimit(`teachernote:${user.id}`, {
    maxRequests: 40,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSeconds} giây.`,
    };
  }

  const validated = validateTeacherNoteInput(note);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  try {
    const sql = getSql();
    const result = await sql.begin(async (tx) => {
      const rows = await tx`
        SELECT r.id, r.thread_id, r.author_id, t.title AS thread_title
        FROM public.replies r
        JOIN public.threads t ON t.id = r.thread_id
        WHERE r.id = ${replyId}::uuid
        FOR UPDATE OF r
      `;
      if (rows.length === 0) {
        return { ok: false as const, error: "Không tìm thấy bình luận này." };
      }

      const row = rows[0];
      const threadId = String(row.thread_id);
      const replyAuthorId = String(row.author_id);
      const threadTitle = String(row.thread_title);

      if (validated.note.length === 0) {
        await tx`
          UPDATE public.replies
          SET
            teacher_note = '',
            teacher_note_by = NULL,
            teacher_note_at = NULL
          WHERE id = ${replyId}::uuid
        `;
        return {
          ok: true as const,
          threadId,
          replyAuthorId,
          threadTitle,
          teacherNote: "",
          teacherNoteByName: null,
          teacherNoteAt: null,
        };
      }

      const updated = await tx`
        UPDATE public.replies
        SET
          teacher_note = ${validated.note},
          teacher_note_by = ${user.id}::uuid,
          teacher_note_at = NOW()
        WHERE id = ${replyId}::uuid
        RETURNING teacher_note_at
      `;

      const teacherNoteAt = updated[0]?.teacher_note_at
        ? new Date(String(updated[0].teacher_note_at)).toISOString()
        : new Date().toISOString();

      return {
        ok: true as const,
        threadId,
        replyAuthorId,
        threadTitle,
        teacherNote: validated.note,
        teacherNoteByName: user.displayName,
        teacherNoteAt,
      };
    });

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    after(async () => {
      const tasks: Promise<unknown>[] = [
        broadcastThreadEventFromServer({
          threadId: result.threadId,
          kind: "moderated",
          senderId: user.id,
          senderName: user.displayName,
          patch: {
            replyId,
            teacherNote: result.teacherNote,
            teacherNoteByName: result.teacherNoteByName,
            teacherNoteAt: result.teacherNoteAt,
          },
        }),
      ];

      if (
        result.teacherNote.length > 0 &&
        result.replyAuthorId !== user.id
      ) {
        tasks.push(
          createNotification({
            userId: result.replyAuthorId,
            type: "new_reply",
            title: `${user.displayName} (Giáo viên) vừa nhận xét lời giải của bạn`,
            body: `${result.threadTitle.slice(0, 80)} — ${result.teacherNote.slice(0, 140)}`,
            href: `/threads/${result.threadId}#reply-${replyId}`,
          })
        );
      }

      await Promise.all(tasks);
    });

    revalidateTag(CACHE_TAGS.threadDetail);

    return {
      ok: true,
      teacherNote: result.teacherNote,
      teacherNoteByName: result.teacherNoteByName,
      teacherNoteAt: result.teacherNoteAt,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể lưu nhận xét của Giáo viên.",
    };
  }
}

"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAGS, getStudyGroupCacheTag } from "@/lib/cache-tags";
import { getSql } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { getCurrentUserProfile } from "@/lib/forum-service";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isStudyGroupMemberRole,
  validateJoinStudyGroupEligibility,
  validateStudyGroupInput,
} from "@/lib/study-group-rules";
import type { StudyGroupMemberRole } from "@/lib/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireAdmin() {
  if (!isDatabaseConfigured()) {
    throw new Error("Chưa kết nối cơ sở dữ liệu Supabase.");
  }
  const user = await getCurrentUserProfile();
  if (!user || user.role !== "admin" || user.isBanned) {
    throw new Error("Chỉ Quản trị viên mới có quyền quản lý Nhóm học tập.");
  }
  return user;
}

function revalidateStudyGroupMembership(slug: string) {
  revalidateTag(CACHE_TAGS.studyGroupsList);
  revalidateTag(getStudyGroupCacheTag(slug));
  revalidatePath("/groups");
  revalidatePath(`/groups/${slug}`);
  revalidatePath("/threads/new");
}

function revalidateStudyGroupAdminMutation(options: {
  slug?: string | null;
  previousSlug?: string | null;
  invalidateThreads?: boolean;
}) {
  revalidateTag(CACHE_TAGS.studyGroups);
  revalidateTag(CACHE_TAGS.studyGroupsList);
  if (options.slug) {
    revalidateTag(getStudyGroupCacheTag(options.slug));
    revalidatePath(`/groups/${options.slug}`);
  }
  if (options.previousSlug && options.previousSlug !== options.slug) {
    revalidateTag(getStudyGroupCacheTag(options.previousSlug));
    revalidatePath(`/groups/${options.previousSlug}`);
  }
  if (options.invalidateThreads) {
    revalidateTag(CACHE_TAGS.threads);
  }
  revalidatePath("/groups");
  revalidatePath("/threads/new");
  revalidatePath("/admin");
}

export async function toggleJoinStudyGroupAction(
  groupId: string
): Promise<{
  ok: boolean;
  joined?: boolean;
  memberCount?: number;
  error?: string;
}> {
  if (!isFeatureEnabled("studyGroups")) {
    return { ok: false, error: "Tính năng Nhóm học tập hiện đang tạm tắt." };
  }
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Chưa kết nối cơ sở dữ liệu." };
  }
  if (!UUID_REGEX.test(groupId)) {
    return { ok: false, error: "Mã nhóm học tập không hợp lệ." };
  }

  const user = await getCurrentUserProfile();
  if (!user) {
    return { ok: false, error: "Vui lòng đăng nhập để tham gia nhóm học tập." };
  }
  if (user.isBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const rate = checkRateLimit(`study-group-join:${user.id}`, {
    maxRequests: 30,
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
    // QUAN TRỌNG (pg@8 PoolClient): mọi truy vấn trên tx phải await tuần tự, KHÔNG Promise.all!
    const result = await sql.begin(async (tx) => {
      const groupRows = await tx`
        SELECT id, slug, is_public, is_archived
        FROM public.study_groups
        WHERE id = ${groupId}::uuid
        LIMIT 1
      `;
      if (groupRows.length === 0) {
        throw new Error("Không tìm thấy nhóm học tập này.");
      }
      const groupRow = groupRows[0];
      const slug = String(groupRow.slug);
      const isPublic = Boolean(groupRow.is_public);
      const isArchived = Boolean(groupRow.is_archived);

      // Khóa dòng profile của người dùng để kiểm tra giới hạn 10 nhóm nguyên tử (tránh race condition)
      await tx`
        SELECT id FROM public.profiles WHERE id = ${user.id}::uuid FOR UPDATE
      `;

      const existingRows = await tx`
        SELECT role
        FROM public.study_group_members
        WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid
        LIMIT 1
      `;
      const alreadyMember = existingRows.length > 0;

      let currentJoinedCount = 0;
      if (!alreadyMember) {
        const countRows = await tx`
          SELECT COUNT(*)::int AS cnt
          FROM public.study_group_members m
          JOIN public.study_groups g ON g.id = m.group_id
          WHERE m.user_id = ${user.id}::uuid
            AND g.is_archived = FALSE
        `;
        currentJoinedCount = Number(countRows[0]?.cnt ?? 0);
      }

      const check = validateJoinStudyGroupEligibility({
        isPublic,
        isArchived,
        currentJoinedCount,
        alreadyMember,
      });
      if (!check.ok) {
        throw new Error(check.error);
      }

      if (check.nextJoined) {
        await tx`
          INSERT INTO public.study_group_members (group_id, user_id, role)
          VALUES (${groupId}::uuid, ${user.id}::uuid, 'member')
          ON CONFLICT (group_id, user_id) DO NOTHING
        `;
      } else {
        await tx`
          DELETE FROM public.study_group_members
          WHERE group_id = ${groupId}::uuid AND user_id = ${user.id}::uuid
        `;
      }

      const memberCountRows = await tx`
        SELECT COUNT(*)::int AS cnt
        FROM public.study_group_members m
        JOIN public.profiles p ON p.id = m.user_id
        WHERE m.group_id = ${groupId}::uuid
          AND p.is_banned = FALSE
      `;

      return {
        joined: check.nextJoined,
        slug,
        memberCount: Number(memberCountRows[0]?.cnt ?? 0),
      };
    });

    revalidateStudyGroupMembership(result.slug);
    return {
      ok: true,
      joined: result.joined,
      memberCount: result.memberCount,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể cập nhật trạng thái tham gia nhóm.",
    };
  }
}

export async function createStudyGroupAction(input: {
  name: string;
  slug?: string;
  description?: string;
  categoryId?: number | null;
  coverColor?: string;
  isPublic?: boolean;
}): Promise<{ ok: boolean; id?: string; slug?: string; error?: string }> {
  try {
    const admin = await requireAdmin();
    const check = validateStudyGroupInput(input);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const sql = getSql();
    const d = check.data;

    if (d.categoryId !== null) {
      const catRows = await sql`
        SELECT id FROM public.categories WHERE id = ${d.categoryId} LIMIT 1
      `;
      if (catRows.length === 0) {
        return {
          ok: false,
          error: "Chuyên mục Toán học được chọn không tồn tại.",
        };
      }
    }

    const rows = await sql`
      INSERT INTO public.study_groups (
        slug,
        name,
        description,
        category_id,
        cover_color,
        is_public,
        created_by
      )
      VALUES (
        ${d.slug},
        ${d.name},
        ${d.description},
        ${d.categoryId},
        ${d.coverColor},
        ${d.isPublic},
        ${admin.id}::uuid
      )
      RETURNING id, slug
    `;

    const savedId = String(rows[0].id);
    const savedSlug = String(rows[0].slug);

    revalidateStudyGroupAdminMutation({ slug: savedSlug });
    return { ok: true, id: savedId, slug: savedSlug };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("duplicate") || msg.includes("unique")) {
      return {
        ok: false,
        error:
          "Đường dẫn (slug) nhóm này đã tồn tại. Vui lòng chọn tên hoặc slug khác.",
      };
    }
    return { ok: false, error: msg || "Không thể tạo nhóm học tập." };
  }
}

export async function updateStudyGroupAction(input: {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  categoryId?: number | null;
  coverColor?: string;
  isPublic?: boolean;
}): Promise<{ ok: boolean; id?: string; slug?: string; error?: string }> {
  try {
    await requireAdmin();
    if (!UUID_REGEX.test(input.id)) {
      return { ok: false, error: "Mã nhóm học tập không hợp lệ." };
    }

    const check = validateStudyGroupInput(input);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const sql = getSql();
    const d = check.data;

    if (d.categoryId !== null) {
      const catRows = await sql`
        SELECT id FROM public.categories WHERE id = ${d.categoryId} LIMIT 1
      `;
      if (catRows.length === 0) {
        return {
          ok: false,
          error: "Chuyên mục Toán học được chọn không tồn tại.",
        };
      }
    }

    const prevRows = await sql`
      SELECT slug FROM public.study_groups WHERE id = ${input.id}::uuid LIMIT 1
    `;
    if (prevRows.length === 0) {
      return { ok: false, error: "Không tìm thấy nhóm học tập cần cập nhật." };
    }
    const previousSlug = String(prevRows[0].slug);

    const rows = await sql`
      UPDATE public.study_groups
      SET
        name = ${d.name},
        slug = ${d.slug},
        description = ${d.description},
        category_id = ${d.categoryId},
        cover_color = ${d.coverColor},
        is_public = ${d.isPublic},
        updated_at = NOW()
      WHERE id = ${input.id}::uuid
      RETURNING id, slug
    `;

    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy nhóm học tập cần cập nhật." };
    }

    const savedSlug = String(rows[0].slug);
    revalidateStudyGroupAdminMutation({
      slug: savedSlug,
      previousSlug,
      invalidateThreads: true,
    });
    return { ok: true, id: String(rows[0].id), slug: savedSlug };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("duplicate") || msg.includes("unique")) {
      return {
        ok: false,
        error: "Đường dẫn (slug) nhóm này đã tồn tại. Vui lòng chọn slug khác.",
      };
    }
    return { ok: false, error: msg || "Không thể cập nhật nhóm học tập." };
  }
}

export async function toggleArchiveStudyGroupAction(
  groupId: string
): Promise<{ ok: boolean; isArchived?: boolean; error?: string }> {
  try {
    await requireAdmin();
    if (!UUID_REGEX.test(groupId)) {
      return { ok: false, error: "Mã nhóm học tập không hợp lệ." };
    }

    const sql = getSql();
    const rows = await sql`
      UPDATE public.study_groups
      SET
        is_archived = NOT is_archived,
        updated_at = NOW()
      WHERE id = ${groupId}::uuid
      RETURNING slug, is_archived
    `;

    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy nhóm học tập." };
    }

    const slug = String(rows[0].slug);
    const isArchived = Boolean(rows[0].is_archived);
    revalidateStudyGroupAdminMutation({ slug, invalidateThreads: true });
    return { ok: true, isArchived };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể cập nhật trạng thái lưu trữ nhóm.",
    };
  }
}

export async function deleteStudyGroupAction(
  groupId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireAdmin();
    if (!UUID_REGEX.test(groupId)) {
      return { ok: false, error: "Mã nhóm học tập không hợp lệ." };
    }

    const sql = getSql();
    const rows = await sql`
      DELETE FROM public.study_groups
      WHERE id = ${groupId}::uuid
      RETURNING slug
    `;

    if (rows.length === 0) {
      return { ok: false, error: "Không tìm thấy nhóm học tập cần xóa." };
    }

    revalidateStudyGroupAdminMutation({
      slug: String(rows[0].slug),
      invalidateThreads: true,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không thể xóa nhóm học tập.",
    };
  }
}

export async function setStudyGroupMemberRoleAction(input: {
  groupId: string;
  userId: string;
  role: StudyGroupMemberRole;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireAdmin();
    if (!UUID_REGEX.test(input.groupId) || !UUID_REGEX.test(input.userId)) {
      return { ok: false, error: "Mã nhóm hoặc mã thành viên không hợp lệ." };
    }
    if (!isStudyGroupMemberRole(input.role)) {
      return { ok: false, error: "Vai trò thành viên nhóm không hợp lệ." };
    }

    const sql = getSql();
    const memberCheckRows = await sql`
      SELECT p.is_banned, g.slug
      FROM public.study_group_members m
      JOIN public.profiles p ON p.id = m.user_id
      JOIN public.study_groups g ON g.id = m.group_id
      WHERE m.group_id = ${input.groupId}::uuid
        AND m.user_id = ${input.userId}::uuid
      LIMIT 1
    `;

    if (memberCheckRows.length === 0) {
      return {
        ok: false,
        error: "Thành viên này chưa tham gia nhóm học tập.",
      };
    }

    if (Boolean(memberCheckRows[0].is_banned) && input.role === "leader") {
      return {
        ok: false,
        error: "Không thể bổ nhiệm thành viên đang bị khóa tài khoản làm Nhóm trưởng.",
      };
    }

    await sql`
      UPDATE public.study_group_members
      SET role = ${input.role}
      WHERE group_id = ${input.groupId}::uuid
        AND user_id = ${input.userId}::uuid
    `;

    const slug = String(memberCheckRows[0].slug);
    revalidateTag(getStudyGroupCacheTag(slug));
    revalidatePath(`/groups/${slug}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể cập nhật vai trò thành viên.",
    };
  }
}

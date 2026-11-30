import { canViewReplyInChallenge } from "./rules";
import type { ReplyItem } from "./types";

export const APPROACH_LABEL_MAX_LENGTH = 40;
export const TEACHER_NOTE_MAX_LENGTH = 1000;

export const MATH_APPROACH_PRESETS = [
  "AM-GM / Cauchy",
  "Cauchy-Schwarz",
  "Đặt ẩn phụ",
  "Biến đổi đại số",
  "Hình học",
  "Phản chứng",
  "Quy nạp",
  "Cách giải khác",
] as const;

export type MathApproachPreset = (typeof MATH_APPROACH_PRESETS)[number];

const PRESET_LOOKUP_MAP = new Map<string, MathApproachPreset>(
  MATH_APPROACH_PRESETS.map((preset) => [preset.toLocaleLowerCase("vi-VN"), preset])
);

const VI_COLLATOR = new Intl.Collator("vi-VN");

/**
 * Chuẩn hóa nhãn hướng tiếp cận / phương pháp giải:
 * - Loại bỏ ký tự điều khiển / xuống dòng / khoảng trắng thừa
 * - Cắt gọn tối đa 40 ký tự
 * - Khớp lại đúng chính tả/chữ hoa nếu trùng 1 trong các preset toán học
 */
export function sanitizeApproachLabel(raw: string | null | undefined): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";

  const truncated = cleaned.slice(0, APPROACH_LABEL_MAX_LENGTH).trim();
  if (!truncated) return "";

  const canonicalPreset = PRESET_LOOKUP_MAP.get(
    truncated.toLocaleLowerCase("vi-VN")
  );
  return canonicalPreset ?? truncated;
}

export function matchMathApproachPreset(
  raw: string | null | undefined
): MathApproachPreset | null {
  const sanitized = sanitizeApproachLabel(raw);
  if (!sanitized) return null;
  return PRESET_LOOKUP_MAP.get(sanitized.toLocaleLowerCase("vi-VN")) ?? null;
}

export function isMathApproachPreset(label: string): label is MathApproachPreset {
  return matchMathApproachPreset(label) !== null;
}

/**
 * Kiểm tra & chuẩn hóa Nhận xét của Giáo viên (Admin-only).
 * Cho phép chuỗi rỗng để xóa nhận xét hiện có; giới hạn tối đa 1000 ký tự.
 */
export function validateTeacherNoteInput(
  raw: string | null | undefined
): { ok: true; note: string } | { ok: false; error: string } {
  if (raw == null) {
    return { ok: true, note: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Nội dung nhận xét của Giáo viên không hợp lệ." };
  }
  const normalized = raw.replace(/\r\n?/g, "\n").trim();
  if (normalized.length > TEACHER_NOTE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Nhận xét của Giáo viên tối đa ${TEACHER_NOTE_MAX_LENGTH} ký tự (hiện tại ${normalized.length} ký tự).`,
    };
  }
  return { ok: true, note: normalized };
}

export interface BlindVisibilityCheckInput {
  isBlindActive: boolean;
  viewerId: string | null;
  viewerRole: "student" | "admin" | null;
  threadAuthorId: string;
  replyAuthorId: string;
  replyAuthorRole: "student" | "admin";
  parentReplyId: string | null;
  parentAuthorId?: string | null;
  parentAuthorRole?: "student" | "admin" | null;
}

/**
 * Kiểm tra chặt chẽ quyền nhìn thấy bình luận (kể cả bình luận con có cha bị ẩn)
 * trong chế độ Blind Submission để các Server Action cộng tác không bao giờ để lộ bài nộp ẩn.
 */
export function isReplyVisibleUnderBlindSubmission(
  input: BlindVisibilityCheckInput
): boolean {
  const canSeeReply = canViewReplyInChallenge({
    isBlindActive: input.isBlindActive,
    viewerId: input.viewerId,
    viewerRole: input.viewerRole,
    threadAuthorId: input.threadAuthorId,
    replyAuthorId: input.replyAuthorId,
    replyAuthorRole: input.replyAuthorRole,
  });
  if (!canSeeReply) return false;

  if (!input.isBlindActive || !input.parentReplyId) {
    return true;
  }

  if (!input.parentAuthorId) {
    return false;
  }

  return canViewReplyInChallenge({
    isBlindActive: true,
    viewerId: input.viewerId,
    viewerRole: input.viewerRole,
    threadAuthorId: input.threadAuthorId,
    replyAuthorId: input.parentAuthorId,
    replyAuthorRole: input.parentAuthorRole === "admin" ? "admin" : "student",
  });
}

export function validateExplanationVoteEligibility(input: {
  viewerId: string;
  viewerRole: "student" | "admin";
  viewerBanned: boolean;
  replyAuthorId: string;
  replyAuthorRole: "student" | "admin";
  threadAuthorId: string;
  isBlindActive: boolean;
  parentReplyId: string | null;
  parentAuthorId?: string | null;
  parentAuthorRole?: "student" | "admin" | null;
  isAuthorBlockedOrMuted: boolean;
}): { ok: true } | { ok: false; error: string } {
  if (input.viewerBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  const visible = isReplyVisibleUnderBlindSubmission({
    isBlindActive: input.isBlindActive,
    viewerId: input.viewerId,
    viewerRole: input.viewerRole,
    threadAuthorId: input.threadAuthorId,
    replyAuthorId: input.replyAuthorId,
    replyAuthorRole: input.replyAuthorRole,
    parentReplyId: input.parentReplyId,
    parentAuthorId: input.parentAuthorId,
    parentAuthorRole: input.parentAuthorRole,
  });

  if (!visible) {
    return { ok: false, error: "Không tìm thấy bình luận này." };
  }

  if (input.viewerId === input.replyAuthorId) {
    return {
      ok: false,
      error: "Bạn không thể tự bình chọn Dễ hiểu cho lời giải của chính mình.",
    };
  }

  if (input.isAuthorBlockedOrMuted) {
    return {
      ok: false,
      error: "Không thể bình chọn cho bình luận của thành viên bạn đang ẩn/chặn.",
    };
  }

  return { ok: true };
}

export function validateMarkBestExplanation(input: {
  callerId: string;
  callerRole: "student" | "admin";
  callerBanned: boolean;
  threadAuthorId: string;
  threadStatus: "open" | "solved" | "closed";
  isBlindActive: boolean;
  replyAuthorId: string;
  replyAuthorRole: "student" | "admin";
  parentReplyId: string | null;
  parentAuthorId?: string | null;
  parentAuthorRole?: "student" | "admin" | null;
  value?: boolean;
}): { ok: true } | { ok: false; error: string } {
  if (input.callerBanned) {
    return { ok: false, error: "Tài khoản của bạn đang tạm khóa." };
  }

  // Kiểm tra quyền nhìn thấy trong Blind Submission TRƯỚC kiểm tra vai trò/sở hữu
  // để tránh oracle rò rỉ sự tồn tại của bài nộp ẩn.
  const visible = isReplyVisibleUnderBlindSubmission({
    isBlindActive: input.isBlindActive,
    viewerId: input.callerId,
    viewerRole: input.callerRole,
    threadAuthorId: input.threadAuthorId,
    replyAuthorId: input.replyAuthorId,
    replyAuthorRole: input.replyAuthorRole,
    parentReplyId: input.parentReplyId,
    parentAuthorId: input.parentAuthorId,
    parentAuthorRole: input.parentAuthorRole,
  });

  if (!visible) {
    return { ok: false, error: "Không tìm thấy bình luận này." };
  }

  const isOwner = input.callerId === input.threadAuthorId;
  const isAdmin = input.callerRole === "admin";
  if (!isOwner && !isAdmin) {
    return {
      ok: false,
      error:
        "Chỉ tác giả bài viết hoặc Quản trị viên mới có quyền đánh dấu Lời giải dễ hiểu nhất.",
    };
  }

  if (!isAdmin && input.threadStatus === "closed") {
    return {
      ok: false,
      error: "Chủ đề đã đóng nên không thể thay đổi Lời giải dễ hiểu nhất.",
    };
  }

  if (input.parentReplyId !== null) {
    return {
      ok: false,
      error:
        "Chỉ có thể đánh dấu lời giải gốc là Lời giải dễ hiểu nhất (không áp dụng cho phản hồi con).",
    };
  }

  const nextValue = input.value ?? true;
  if (!isAdmin && nextValue && input.callerId === input.replyAuthorId) {
    return {
      ok: false,
      error:
        "Bạn không thể tự đánh dấu lời giải của chính mình là Lời giải dễ hiểu nhất.",
    };
  }

  return { ok: true };
}

export type ReplySortMode = "default" | "best_explanation" | "compare_approaches";

type SortableReply = Pick<
  ReplyItem,
  | "id"
  | "isAccepted"
  | "isBestExplanation"
  | "explanationVotesCount"
  | "approachLabel"
  | "upvotesCount"
  | "createdAt"
>;

/**
 * Hiển thị thanh lọc/sắp xếp cộng tác khi có >= 2 lời giải gốc có gắn hướng tiếp cận
 * hoặc đã được đánh dấu/bình chọn Dễ hiểu.
 */
export function hasCollaborativeSortOptions(
  roots: readonly Pick<
    ReplyItem,
    "approachLabel" | "isBestExplanation" | "explanationVotesCount"
  >[]
): boolean {
  let count = 0;
  for (const r of roots) {
    if (
      Boolean(r.approachLabel?.trim()) ||
      Boolean(r.isBestExplanation) ||
      (r.explanationVotesCount ?? 0) > 0
    ) {
      count += 1;
      if (count >= 2) return true;
    }
  }
  return false;
}

export function collectDistinctApproaches(
  roots: readonly Pick<ReplyItem, "approachLabel">[]
): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const r of roots) {
    const label = sanitizeApproachLabel(r.approachLabel);
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return VI_COLLATOR.compare(a.label, b.label);
    });
}

export function sortAndFilterRootReplies<T extends SortableReply>(
  roots: readonly T[],
  mode: ReplySortMode,
  selectedApproach?: string | null
): T[] {
  const targetApproach = sanitizeApproachLabel(selectedApproach);
  const prepared = roots
    .map((item) => ({
      item,
      label: sanitizeApproachLabel(item.approachLabel),
      createdMs: Date.parse(item.createdAt) || 0,
    }))
    .filter((entry) => !targetApproach || entry.label === targetApproach);

  if (mode === "default") {
    return prepared.map((entry) => entry.item);
  }

  if (mode === "best_explanation") {
    prepared.sort((a, b) => {
      if (a.item.isBestExplanation !== b.item.isBestExplanation) {
        return a.item.isBestExplanation ? -1 : 1;
      }
      if (b.item.explanationVotesCount !== a.item.explanationVotesCount) {
        return b.item.explanationVotesCount - a.item.explanationVotesCount;
      }
      if (a.item.isAccepted !== b.item.isAccepted) {
        return a.item.isAccepted ? -1 : 1;
      }
      if (b.item.upvotesCount !== a.item.upvotesCount) {
        return b.item.upvotesCount - a.item.upvotesCount;
      }
      return a.createdMs - b.createdMs;
    });
    return prepared.map((entry) => entry.item);
  }

  // mode === "compare_approaches": nhóm lời giải theo hướng tiếp cận để dễ đối chiếu
  prepared.sort((a, b) => {
    const hasA = a.label.length > 0;
    const hasB = b.label.length > 0;
    if (hasA !== hasB) return hasA ? -1 : 1;
    if (hasA && hasB && a.label !== b.label) {
      return VI_COLLATOR.compare(a.label, b.label);
    }
    if (a.item.isBestExplanation !== b.item.isBestExplanation) {
      return a.item.isBestExplanation ? -1 : 1;
    }
    if (a.item.isAccepted !== b.item.isAccepted) {
      return a.item.isAccepted ? -1 : 1;
    }
    if (b.item.explanationVotesCount !== a.item.explanationVotesCount) {
      return b.item.explanationVotesCount - a.item.explanationVotesCount;
    }
    return a.createdMs - b.createdMs;
  });
  return prepared.map((entry) => entry.item);
}

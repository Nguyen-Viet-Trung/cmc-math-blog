import { describe, expect, it } from "vitest";
import {
  APPROACH_LABEL_MAX_LENGTH,
  collectDistinctApproaches,
  hasCollaborativeSortOptions,
  isMathApproachPreset,
  isReplyVisibleUnderBlindSubmission,
  matchMathApproachPreset,
  MATH_APPROACH_PRESETS,
  sanitizeApproachLabel,
  sortAndFilterRootReplies,
  TEACHER_NOTE_MAX_LENGTH,
  validateExplanationVoteEligibility,
  validateMarkBestExplanation,
  validateTeacherNoteInput,
} from "../collaborative-rules";

describe("Sprint 2B — Approach Label Sanitization & Preset Matching", () => {
  it("cung cấp đủ 8 preset toán học chuẩn và khớp không phân biệt hoa thường", () => {
    expect(MATH_APPROACH_PRESETS).toEqual([
      "AM-GM / Cauchy",
      "Cauchy-Schwarz",
      "Đặt ẩn phụ",
      "Biến đổi đại số",
      "Hình học",
      "Phản chứng",
      "Quy nạp",
      "Cách giải khác",
    ]);

    expect(sanitizeApproachLabel("  am-gm / cauchy  ")).toBe("AM-GM / Cauchy");
    expect(sanitizeApproachLabel("đặt   ẩn\tphụ")).toBe("Đặt ẩn phụ");
    expect(sanitizeApproachLabel("PHẢN CHỨNG")).toBe("Phản chứng");

    expect(matchMathApproachPreset("cauchy-schwarz")).toBe("Cauchy-Schwarz");
    expect(isMathApproachPreset("Quy nạp")).toBe(true);
    expect(isMathApproachPreset("Tam thức bậc hai")).toBe(false);
    expect(matchMathApproachPreset("Tam thức bậc hai")).toBeNull();
  });

  it("loại bỏ ký tự điều khiển, gom khoảng trắng và cắt gọn tối đa 40 ký tự", () => {
    expect(sanitizeApproachLabel(null)).toBe("");
    expect(sanitizeApproachLabel(undefined)).toBe("");
    expect(sanitizeApproachLabel("   \n\t  ")).toBe("");
    expect(sanitizeApproachLabel("Biến đổi\r\n  tương\u200Bđương")).toBe(
      "Biến đổi tương đương"
    );

    const longInput =
      "Phương pháp đánh giá bất đẳng thức bằng đạo hàm cấp hai nâng cao";
    const sanitized = sanitizeApproachLabel(longInput);
    expect(sanitized.length).toBeLessThanOrEqual(APPROACH_LABEL_MAX_LENGTH);
    expect(sanitized).toBe(longInput.slice(0, APPROACH_LABEL_MAX_LENGTH).trim());
  });
});

describe("Sprint 2B — Teacher Note Validation", () => {
  it("cho phép rỗng (để xóa nhận xét), chuẩn hóa xuống dòng và kiểm tra biên 1000 ký tự", () => {
    expect(validateTeacherNoteInput("")).toEqual({ ok: true, note: "" });
    expect(validateTeacherNoteInput("   \n  ")).toEqual({ ok: true, note: "" });
    expect(validateTeacherNoteInput(null)).toEqual({ ok: true, note: "" });
    expect(validateTeacherNoteInput("  Bước 1 tốt.\r\nBước 2 cần chứng minh dấu =.  ")).toEqual({
      ok: true,
      note: "Bước 1 tốt.\nBước 2 cần chứng minh dấu =.",
    });

    const exactLimit = "a".repeat(TEACHER_NOTE_MAX_LENGTH);
    const atLimit = validateTeacherNoteInput(exactLimit);
    expect(atLimit.ok).toBe(true);
    if (atLimit.ok) {
      expect(atLimit.note.length).toBe(TEACHER_NOTE_MAX_LENGTH);
    }

    const overLimit = validateTeacherNoteInput(
      "a".repeat(TEACHER_NOTE_MAX_LENGTH + 1)
    );
    expect(overLimit.ok).toBe(false);
  });
});

describe("Sprint 2B — Blind Submission & Collaborative Action Safety", () => {
  it("chặn tuyệt đối xem hoặc bầu chọn bài nộp ẩn (kể cả phản hồi con của Admin vào bài nộp ẩn)", () => {
    // Học sinh B không thể thấy bài nộp của Học sinh A khi Blind Submission đang bật
    expect(
      isReplyVisibleUnderBlindSubmission({
        isBlindActive: true,
        viewerId: "student-b",
        viewerRole: "student",
        threadAuthorId: "admin-1",
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      })
    ).toBe(false);

    // Học sinh B cũng không thể thấy bình luận con của Admin trả lời bài nộp ẩn của Học sinh A
    expect(
      isReplyVisibleUnderBlindSubmission({
        isBlindActive: true,
        viewerId: "student-b",
        viewerRole: "student",
        threadAuthorId: "admin-1",
        replyAuthorId: "admin-1",
        replyAuthorRole: "admin",
        parentReplyId: "reply-a",
        parentAuthorId: "student-a",
        parentAuthorRole: "student",
      })
    ).toBe(false);

    // Nhưng chính Học sinh A và Admin thì nhìn thấy
    expect(
      isReplyVisibleUnderBlindSubmission({
        isBlindActive: true,
        viewerId: "student-a",
        viewerRole: "student",
        threadAuthorId: "admin-1",
        replyAuthorId: "admin-1",
        replyAuthorRole: "admin",
        parentReplyId: "reply-a",
        parentAuthorId: "student-a",
        parentAuthorRole: "student",
      })
    ).toBe(true);

    expect(
      isReplyVisibleUnderBlindSubmission({
        isBlindActive: true,
        viewerId: "admin-2",
        viewerRole: "admin",
        threadAuthorId: "admin-1",
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      })
    ).toBe(true);
  });

  it("chặn bầu chọn Dễ hiểu cho bài ẩn, tự bầu chọn, user bị khóa hoặc tác giả đang bị mute/block", () => {
    const blindVote = validateExplanationVoteEligibility({
      viewerId: "student-b",
      viewerRole: "student",
      viewerBanned: false,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      threadAuthorId: "admin-1",
      isBlindActive: true,
      parentReplyId: null,
      isAuthorBlockedOrMuted: false,
    });
    expect(blindVote.ok).toBe(false);

    const selfVote = validateExplanationVoteEligibility({
      viewerId: "student-a",
      viewerRole: "student",
      viewerBanned: false,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      threadAuthorId: "student-owner",
      isBlindActive: false,
      parentReplyId: null,
      isAuthorBlockedOrMuted: false,
    });
    expect(selfVote.ok).toBe(false);

    const mutedVote = validateExplanationVoteEligibility({
      viewerId: "student-b",
      viewerRole: "student",
      viewerBanned: false,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      threadAuthorId: "student-owner",
      isBlindActive: false,
      parentReplyId: null,
      isAuthorBlockedOrMuted: true,
    });
    expect(mutedVote.ok).toBe(false);

    const bannedVote = validateExplanationVoteEligibility({
      viewerId: "student-b",
      viewerRole: "student",
      viewerBanned: true,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      threadAuthorId: "student-owner",
      isBlindActive: false,
      parentReplyId: null,
      isAuthorBlockedOrMuted: false,
    });
    expect(bannedVote.ok).toBe(false);

    const validVote = validateExplanationVoteEligibility({
      viewerId: "student-b",
      viewerRole: "student",
      viewerBanned: false,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      threadAuthorId: "student-owner",
      isBlindActive: false,
      parentReplyId: null,
      isAuthorBlockedOrMuted: false,
    });
    expect(validVote).toEqual({ ok: true });
  });

  it("chỉ cho phép tác giả đề bài hoặc Admin đánh dấu Lời giải dễ hiểu nhất cho lời giải gốc", () => {
    expect(
      validateMarkBestExplanation({
        callerId: "student-other",
        callerRole: "student",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "open",
        isBlindActive: false,
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      }).ok
    ).toBe(false);

    expect(
      validateMarkBestExplanation({
        callerId: "student-owner",
        callerRole: "student",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "solved",
        isBlindActive: false,
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      })
    ).toEqual({ ok: true });

    // Không đánh dấu cho phản hồi con (sub-comment)
    expect(
      validateMarkBestExplanation({
        callerId: "student-owner",
        callerRole: "student",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "open",
        isBlindActive: false,
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: "parent-1",
      }).ok
    ).toBe(false);

    // Chủ đề đã đóng: tác giả thường bị chặn, Admin vẫn được phép
    expect(
      validateMarkBestExplanation({
        callerId: "student-owner",
        callerRole: "student",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "closed",
        isBlindActive: false,
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      }).ok
    ).toBe(false);

    expect(
      validateMarkBestExplanation({
        callerId: "admin-1",
        callerRole: "admin",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "closed",
        isBlindActive: false,
        replyAuthorId: "student-a",
        replyAuthorRole: "student",
        parentReplyId: null,
      })
    ).toEqual({ ok: true });

    // Blind Submission: học sinh không được thấy bài ẩn phải nhận lỗi "Không tìm thấy bình luận này." (chống oracle)
    const blindProbe = validateMarkBestExplanation({
      callerId: "student-other",
      callerRole: "student",
      callerBanned: false,
      threadAuthorId: "admin-1",
      threadStatus: "open",
      isBlindActive: true,
      replyAuthorId: "student-a",
      replyAuthorRole: "student",
      parentReplyId: null,
      value: true,
    });
    expect(blindProbe).toEqual({
      ok: false,
      error: "Không tìm thấy bình luận này.",
    });

    // Self-action guard: học sinh là tác giả bài viết không được tự đánh dấu lời giải của chính mình
    const selfMark = validateMarkBestExplanation({
      callerId: "student-owner",
      callerRole: "student",
      callerBanned: false,
      threadAuthorId: "student-owner",
      threadStatus: "open",
      isBlindActive: false,
      replyAuthorId: "student-owner",
      replyAuthorRole: "student",
      parentReplyId: null,
      value: true,
    });
    expect(selfMark.ok).toBe(false);

    // Cho phép gỡ đánh dấu (value = false) và cho phép Admin đánh dấu lời giải mẫu của chính mình
    expect(
      validateMarkBestExplanation({
        callerId: "student-owner",
        callerRole: "student",
        callerBanned: false,
        threadAuthorId: "student-owner",
        threadStatus: "open",
        isBlindActive: false,
        replyAuthorId: "student-owner",
        replyAuthorRole: "student",
        parentReplyId: null,
        value: false,
      })
    ).toEqual({ ok: true });

    expect(
      validateMarkBestExplanation({
        callerId: "admin-1",
        callerRole: "admin",
        callerBanned: false,
        threadAuthorId: "admin-1",
        threadStatus: "open",
        isBlindActive: false,
        replyAuthorId: "admin-1",
        replyAuthorRole: "admin",
        parentReplyId: null,
        value: true,
      })
    ).toEqual({ ok: true });
  });
});

describe("Sprint 2B — Client-Side Collaborative Sort & Filter Helpers", () => {
  const sampleReplies = [
    {
      id: "r1",
      isAccepted: true,
      isBestExplanation: false,
      explanationVotesCount: 1,
      approachLabel: "Hình học",
      upvotesCount: 5,
      createdAt: "2026-01-01T10:00:00.000Z",
    },
    {
      id: "r2",
      isAccepted: false,
      isBestExplanation: true,
      explanationVotesCount: 4,
      approachLabel: "AM-GM / Cauchy",
      upvotesCount: 2,
      createdAt: "2026-01-01T11:00:00.000Z",
    },
    {
      id: "r3",
      isAccepted: false,
      isBestExplanation: false,
      explanationVotesCount: 7,
      approachLabel: "AM-GM / Cauchy",
      upvotesCount: 3,
      createdAt: "2026-01-01T12:00:00.000Z",
    },
    {
      id: "r4",
      isAccepted: false,
      isBestExplanation: false,
      explanationVotesCount: 0,
      approachLabel: "",
      upvotesCount: 1,
      createdAt: "2026-01-01T13:00:00.000Z",
    },
  ];

  it("chỉ bật thanh lọc/sắp xếp khi có >= 2 lời giải có hướng tiếp cận hoặc lượt Dễ hiểu", () => {
    expect(hasCollaborativeSortOptions([sampleReplies[0], sampleReplies[3]])).toBe(
      false
    );
    expect(hasCollaborativeSortOptions([sampleReplies[0], sampleReplies[1]])).toBe(
      true
    );
  });

  it("gom nhóm và sắp xếp chính xác theo Dễ hiểu nhất và So sánh các hướng giải", () => {
    expect(collectDistinctApproaches(sampleReplies)).toEqual([
      { label: "AM-GM / Cauchy", count: 2 },
      { label: "Hình học", count: 1 },
    ]);

    const byBest = sortAndFilterRootReplies(sampleReplies, "best_explanation");
    expect(byBest.map((r) => r.id)).toEqual(["r2", "r3", "r1", "r4"]);

    const byCompare = sortAndFilterRootReplies(
      sampleReplies,
      "compare_approaches"
    );
    expect(byCompare.map((r) => r.id)).toEqual(["r2", "r3", "r1", "r4"]);

    const filteredOnlyAmGm = sortAndFilterRootReplies(
      sampleReplies,
      "default",
      "am-gm / cauchy"
    );
    expect(filteredOnlyAmGm.map((r) => r.id)).toEqual(["r2", "r3"]);
  });
});

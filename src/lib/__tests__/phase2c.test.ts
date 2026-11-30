import { describe, expect, it } from "vitest";
import { COVER_ACCENT_BAR, getCoverAccentClass } from "../cover-accent";
import {
  buildLearningNextSteps,
  computeActiveCampaignCandidates,
  computeActiveCollectionsProgress,
  computeCollectionProgressPercent,
  computeTopicActivityScore,
  computeTopicProgress,
  createEmptyLearningDashboard,
  filterUnansweredCandidates,
  MAX_LEARNING_NEXT_STEPS,
  TOPIC_ACTIVITY_WEIGHTS,
} from "../learning-service";
import {
  getRoutePageTitle,
  isNavRouteActive,
  NAV_GROUPS,
} from "../navigation";

describe("Sprint 2C — Topic Activity Percentage Calculation & Empty States", () => {
  it("tính điểm hoạt động theo trọng số chuẩn và chuẩn hóa phần trăm tương đối 0..100", () => {
    expect(TOPIC_ACTIVITY_WEIGHTS).toEqual({
      acceptedSolution: 3,
      threadPosted: 2,
      bookmarked: 1,
    });

    expect(
      computeTopicActivityScore({
        acceptedSolutions: 4,
        threadsPosted: 2,
        bookmarkedCount: 4,
      })
    ).toBe(20);

    // Chống số âm và NaN
    expect(
      computeTopicActivityScore({
        acceptedSolutions: -3,
        threadsPosted: Number.NaN,
        bookmarkedCount: 2.9,
      })
    ).toBe(2);

    const progress = computeTopicProgress(
      [
        {
          categoryId: 1,
          slug: "dai-so",
          name: "Đại số & Bất đẳng thức",
          color: "blue",
          acceptedSolutions: 4,
          threadsPosted: 2,
          bookmarkedCount: 4, // score = 20 (100%)
        },
        {
          categoryId: 2,
          slug: "hinh-hoc",
          name: "Hình học phẳng & Không gian",
          color: "emerald",
          acceptedSolutions: 2,
          threadsPosted: 1,
          bookmarkedCount: 2, // score = 10 (50%)
        },
        {
          categoryId: 3,
          slug: "so-hoc-to-hop",
          name: "Số học & Tổ hợp - Xác suất",
          color: "amber",
          acceptedSolutions: 0,
          threadsPosted: 0,
          bookmarkedCount: 0, // score = 0 (0%)
        },
      ],
      ["HINH-HOC"]
    );

    expect(progress.map((p) => p.activityScore)).toEqual([20, 10, 0]);
    expect(progress.map((p) => p.activityPercent)).toEqual([100, 50, 0]);
    expect(progress.map((p) => p.isFavorite)).toEqual([false, true, false]);
  });

  it("xử lý an toàn trạng thái rỗng (0 hoạt động, 0 chuyên mục, chuyên đề rỗng)", () => {
    expect(computeTopicProgress([])).toEqual([]);

    const allZero = computeTopicProgress([
      {
        categoryId: 1,
        slug: "dai-so",
        name: "Đại số",
        color: "blue",
        acceptedSolutions: 0,
        threadsPosted: 0,
        bookmarkedCount: 0,
      },
      {
        categoryId: 2,
        slug: "giai-tich",
        name: "Giải tích",
        color: "indigo",
        acceptedSolutions: 0,
        threadsPosted: 0,
        bookmarkedCount: 0,
      },
    ]);
    expect(allZero.every((t) => t.activityPercent === 0)).toBe(true);
    expect(allZero.every((t) => t.activityScore === 0)).toBe(true);

    expect(computeCollectionProgressPercent(0, 0)).toBe(0);
    expect(computeCollectionProgressPercent(2, 5)).toBe(40);
    expect(computeCollectionProgressPercent(9, 5)).toBe(100);

    const emptyDash = createEmptyLearningDashboard("Minh Anh");
    expect(emptyDash.displayName).toBe("Minh Anh");
    expect(emptyDash.hasAnyActivity).toBe(false);
    expect(emptyDash.summary.totalSolvedThreads).toBe(0);
    expect(emptyDash.topicProgress).toEqual([]);
    expect(emptyDash.activeCollections).toEqual([]);
    expect(emptyDash.nextSteps).toEqual([]);
  });
});

describe("Sprint 2C — Next Steps Prioritization, Deduplication & Hard Cap", () => {
  const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);

  const topicProgress = computeTopicProgress(
    [
      {
        categoryId: 1,
        slug: "dai-so",
        name: "Đại số",
        color: "blue",
        acceptedSolutions: 5,
        threadsPosted: 2,
        bookmarkedCount: 1, // score = 20 (cao nhất)
      },
      {
        categoryId: 2,
        slug: "hinh-hoc",
        name: "Hình học",
        color: "emerald",
        acceptedSolutions: 1,
        threadsPosted: 0,
        bookmarkedCount: 0, // score = 3 (trung bình)
      },
      {
        categoryId: 3,
        slug: "so-hoc",
        name: "Số học",
        color: "amber",
        acceptedSolutions: 0,
        threadsPosted: 0,
        bookmarkedCount: 0, // score = 0 (thấp nhất)
      },
    ],
    ["dai-so"]
  );

  it("ưu tiên câu hỏi thuộc chuyên mục yêu thích trước, sau đó đến chuyên mục ít hoạt động nhất và mới nhất", () => {
    const steps = buildLearningNextSteps({
      unansweredCandidates: [
        {
          id: "t-hinh-old",
          title: "Bài Hình học cũ",
          bountyPoints: 10,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-28T10:00:00.000Z",
          categorySlug: "hinh-hoc",
          categoryName: "Hình học",
          authorName: "An",
        },
        {
          id: "t-sohoc-new",
          title: "Bài Số học mới",
          bountyPoints: 15,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-30T10:00:00.000Z",
          categorySlug: "so-hoc",
          categoryName: "Số học",
          authorName: "Bình",
        },
        {
          id: "t-daiso-fav",
          title: "Bài Đại số yêu thích",
          bountyPoints: 20,
          gradeTag: "Lớp 11",
          createdAt: "2026-11-29T10:00:00.000Z",
          categorySlug: "dai-so",
          categoryName: "Đại số",
          authorName: "Chi",
        },
        {
          id: "t-sohoc-older",
          title: "Bài Số học cũ hơn",
          bountyPoints: 10,
          gradeTag: "Lớp 9",
          createdAt: "2026-11-27T10:00:00.000Z",
          categorySlug: "so-hoc",
          categoryName: "Số học",
          authorName: "Dũng",
        },
      ],
      activeCampaignCandidates: [],
      bookmarkedCandidates: [],
      topicProgress,
      favoriteCategories: ["dai-so"],
      nowMs,
    });

    // Tối đa 3 câu hỏi chưa có lời giải, đúng thứ tự: favorite -> lowest-activity newest -> lowest-activity older
    expect(steps).toHaveLength(3);
    expect(steps.map((s) => s.id)).toEqual([
      "thread:t-daiso-fav",
      "thread:t-sohoc-new",
      "thread:t-sohoc-older",
    ]);
  });

  it("loại trùng bài vừa là câu hỏi chưa giải vừa nằm trong Sổ tay, bỏ qua giải đấu đã mở hết Award và giữ trần tối đa 6 gợi ý", () => {
    const steps = buildLearningNextSteps({
      unansweredCandidates: [
        {
          id: "t-1",
          title: "Câu hỏi chưa giải 1",
          bountyPoints: 10,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-30T11:00:00.000Z",
          categorySlug: "dai-so",
          categoryName: "Đại số",
          authorName: "An",
        },
        {
          id: "t-2",
          title: "Câu hỏi chưa giải 2",
          bountyPoints: 15,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-30T10:00:00.000Z",
          categorySlug: "so-hoc",
          categoryName: "Số học",
          authorName: "Bình",
        },
        {
          id: "t-3",
          title: "Câu hỏi chưa giải 3",
          bountyPoints: 20,
          gradeTag: "Lớp 11",
          createdAt: "2026-11-30T09:00:00.000Z",
          categorySlug: "hinh-hoc",
          categoryName: "Hình học",
          authorName: "Chi",
        },
      ],
      activeCampaignCandidates: [
        {
          id: "c-done-awards",
          slug: "da-xong-award",
          title: "Giải đấu đã mở hết huy hiệu",
          endsAt: "2026-12-05T16:59:00.000Z",
          totalThreads: 4,
          completedThreads: 2,
          totalAwards: 2,
          unlockedAwards: 2, // Đã mở hết Award -> bỏ qua
          nextRequiredCount: null,
          nextBadgeName: null,
        },
        {
          id: "c-active-1",
          slug: "mua-dong-1",
          title: "Thử thách Mùa Đông",
          endsAt: "2026-12-10T16:59:00.000Z",
          totalThreads: 5,
          completedThreads: 1,
          totalAwards: 2,
          unlockedAwards: 0,
          nextRequiredCount: 2,
          nextBadgeName: "Chiến binh Mùa Đông",
        },
        {
          id: "c-active-2",
          slug: "hinh-hoc-sprint",
          title: "Tuần lễ Hình học",
          endsAt: "2026-12-15T16:59:00.000Z",
          totalThreads: 3,
          completedThreads: 0,
          totalAwards: 1,
          unlockedAwards: 0,
          nextRequiredCount: 3,
          nextBadgeName: "Bậc thầy Hình học",
        },
        {
          id: "c-active-3",
          slug: "extra-campaign",
          title: "Giải đấu thứ 3 (bị cắt bởi cap 2)",
          endsAt: "2026-12-20T16:59:00.000Z",
          totalThreads: 3,
          completedThreads: 0,
          totalAwards: 1,
          unlockedAwards: 0,
          nextRequiredCount: 1,
          nextBadgeName: "Khởi động",
        },
      ],
      bookmarkedCandidates: [
        {
          // Trùng t-1 ở unansweredCandidates -> phải bị deduplicate!
          id: "t-1",
          title: "Câu hỏi chưa giải 1",
          bountyPoints: 10,
          replyCount: 0,
          bookmarkedAt: "2026-11-30T11:30:00.000Z",
          categorySlug: "dai-so",
          categoryName: "Đại số",
        },
        {
          id: "t-bm-1",
          title: "Bài trong Sổ tay 1",
          bountyPoints: 15,
          replyCount: 2,
          bookmarkedAt: "2026-11-29T11:30:00.000Z",
          categorySlug: "hinh-hoc",
          categoryName: "Hình học",
        },
        {
          id: "t-bm-2",
          title: "Bài trong Sổ tay 2",
          bountyPoints: 25,
          replyCount: 1,
          bookmarkedAt: "2026-11-28T11:30:00.000Z",
          categorySlug: "so-hoc",
          categoryName: "Số học",
        },
      ],
      topicProgress,
      favoriteCategories: ["dai-so"],
      nowMs,
    });

    // Tổng cứng tối đa 6 (2 campaigns + 2 unanswered + 2 bookmarks) và không trùng id
    expect(steps).toHaveLength(MAX_LEARNING_NEXT_STEPS);
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);

    expect(steps.filter((s) => s.kind === "active_campaign")).toHaveLength(2);
    expect(steps.filter((s) => s.kind === "unanswered_question")).toHaveLength(2);
    expect(steps.filter((s) => s.kind === "bookmarked_unsolved")).toHaveLength(2);

    // Không chứa campaign đã mở hết award và không trùng thread:t-1 ở bookmark
    expect(steps.some((s) => s.id === "campaign:c-done-awards")).toBe(false);
    expect(steps.map((s) => s.id)).toEqual([
      "campaign:c-active-1",
      "campaign:c-active-2",
      "thread:t-1",
      "thread:t-2",
      "thread:t-bm-1",
      "thread:t-bm-2",
    ]);
  });
});

describe("Sprint 2C — Navigation Wiring cho /learning", () => {
  it("gắn mục Lộ trình học tập vào nhóm Secondary và trả về đúng tiêu đề route", () => {
    expect(getRoutePageTitle("/learning")).toBe("Lộ trình học tập");
    expect(isNavRouteActive("/learning", "/learning")).toBe(true);
    expect(isNavRouteActive("/learning", "/")).toBe(false);

    const secondaryGroup = NAV_GROUPS.find((g) => g.id === "secondary");
    expect(secondaryGroup).toBeDefined();
    expect(
      secondaryGroup?.items.some(
        (item) => item.href === "/learning" && item.label === "Lộ trình học tập"
      )
    ).toBe(true);
  });
});

describe("Sprint 2C — Shared Pool Computations & Accent Mapping", () => {
  const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);

  it("ánh xạ đủ màu nhấn chuyên mục bao gồm indigo và slate", () => {
    expect(COVER_ACCENT_BAR.indigo).toBe("bg-primary/70");
    expect(COVER_ACCENT_BAR.slate).toBe("bg-muted-foreground");
    expect(getCoverAccentClass("slate")).toBe("bg-muted-foreground");
    expect(getCoverAccentClass("indigo")).toBe("bg-primary/70");
  });

  it("xếp hạng chuyên đề ôn luyện theo đang làm -> đã hoàn thành -> chưa chạm và bỏ qua chuyên đề rỗng", () => {
    const result = computeActiveCollectionsProgress(
      [
        {
          id: "col-empty",
          slug: "rong",
          title: "Rỗng",
          description: "",
          coverColor: "blue",
          updatedAt: "2026-11-30T11:00:00.000Z",
          threadIds: [],
        },
        {
          id: "col-untouched",
          slug: "chua-cham",
          title: "Chưa chạm",
          description: "",
          coverColor: "indigo",
          updatedAt: "2026-11-30T11:00:00.000Z",
          threadIds: ["t9", "t10"],
        },
        {
          id: "col-done",
          slug: "da-xong",
          title: "Đã hoàn thành",
          description: "",
          coverColor: "emerald",
          updatedAt: "2026-11-29T11:00:00.000Z",
          threadIds: ["t1"],
        },
        {
          id: "col-inprogress",
          slug: "dang-lam",
          title: "Đang ôn luyện",
          description: "",
          coverColor: "amber",
          updatedAt: "2026-11-28T11:00:00.000Z",
          threadIds: ["t1", "t2", "t3"],
        },
      ],
      new Set(["t1"]),
      new Set(["t2"])
    );

    expect(result.map((c) => c.id)).toEqual([
      "col-inprogress",
      "col-done",
      "col-untouched",
    ]);
    expect(result[0]).toMatchObject({
      solvedByUserCount: 1,
      bookmarkedByUserCount: 1,
      touchedCount: 2,
      totalThreads: 3,
      progressPercent: 67,
    });
  });

  it("lọc giải đấu đang hoạt động, bỏ qua giải đấu hết hạn/chưa mở/hết huy hiệu và xác định mốc kế tiếp", () => {
    const result = computeActiveCampaignCandidates(
      [
        {
          id: "camp-expired",
          slug: "het-han",
          title: "Đã hết hạn",
          startsAt: "2026-11-01T00:00:00.000Z",
          endsAt: "2026-11-29T00:00:00.000Z",
          threadIds: ["t1", "t2"],
          awards: [{ id: "a1", badgeName: "B1", requiredCompletedCount: 1 }],
        },
        {
          id: "camp-active",
          slug: "dang-mo",
          title: "Đang mở",
          startsAt: "2026-11-01T00:00:00.000Z",
          endsAt: "2026-12-10T00:00:00.000Z",
          threadIds: ["t1", "t2", "t3"],
          awards: [
            { id: "a1", badgeName: "Khởi động", requiredCompletedCount: 1 },
            { id: "a2", badgeName: "Chinh phục", requiredCompletedCount: 3 },
          ],
        },
      ],
      new Set(["t1"]),
      new Set(["a1"]),
      nowMs
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "camp-active",
      totalThreads: 3,
      completedThreads: 1,
      totalAwards: 2,
      unlockedAwards: 1,
      nextRequiredCount: 3,
      nextBadgeName: "Chinh phục",
    });
  });

  it("lọc câu hỏi chưa có lời giải loại bỏ tác giả là chính mình và người bị chặn", () => {
    const filtered = filterUnansweredCandidates(
      [
        {
          id: "q-self",
          authorId: "u-me",
          title: "Tự đăng",
          bountyPoints: 10,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-30T10:00:00.000Z",
          categorySlug: "dai-so",
          categoryName: "Đại số",
          authorName: "Me",
        },
        {
          id: "q-blocked",
          authorId: "u-bad",
          title: "Bị chặn",
          bountyPoints: 10,
          gradeTag: "Lớp 10",
          createdAt: "2026-11-30T10:00:00.000Z",
          categorySlug: "dai-so",
          categoryName: "Đại số",
          authorName: "Bad",
        },
        {
          id: "q-ok",
          authorId: "u-peer",
          title: "Hợp lệ",
          bountyPoints: 15,
          gradeTag: "Lớp 11",
          createdAt: "2026-11-30T10:00:00.000Z",
          categorySlug: "giai-tich",
          categoryName: "Giải tích",
          authorName: "Peer",
        },
      ],
      "u-me",
      new Set(["u-bad"])
    );

    expect(filtered.map((q) => q.id)).toEqual(["q-ok"]);
  });
});

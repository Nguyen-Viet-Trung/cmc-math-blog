import { describe, expect, it } from "vitest";
import { normalizeAdminTab } from "../../app/admin/_components/admin-tabs";
import { CACHE_TAGS, getStudyGroupCacheTag } from "../cache-tags";
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAG_ENV_MAP,
  resolveFeatureFlags,
} from "../feature-flags";
import { getRoutePageTitle, isNavRouteActive } from "../navigation";
import {
  isStudyGroupMemberRole,
  isValidStudyGroupCoverColor,
  MAX_JOINED_STUDY_GROUPS,
  normalizeStudyGroupCoverColor,
  slugifyStudyGroupName,
  STUDY_GROUP_COVER_COLORS,
  validateJoinStudyGroupEligibility,
  validateStudyGroupInput,
} from "../study-group-rules";

describe("Sprint 2A — Phase 2A Feature Flags", () => {
  it("bật mặc định 3 cờ Phase 2A và ánh xạ chính xác biến môi trường NEXT_PUBLIC_FF_*", () => {
    expect(DEFAULT_FEATURE_FLAGS.studyGroups).toBe(true);
    expect(DEFAULT_FEATURE_FLAGS.collaborativeSolving).toBe(true);
    expect(DEFAULT_FEATURE_FLAGS.learningDashboard).toBe(true);

    expect(FEATURE_FLAG_ENV_MAP.studyGroups).toBe(
      "NEXT_PUBLIC_FF_STUDY_GROUPS"
    );
    expect(FEATURE_FLAG_ENV_MAP.collaborativeSolving).toBe(
      "NEXT_PUBLIC_FF_COLLABORATIVE_SOLVING"
    );
    expect(FEATURE_FLAG_ENV_MAP.learningDashboard).toBe(
      "NEXT_PUBLIC_FF_LEARNING_DASHBOARD"
    );

    const defaults = resolveFeatureFlags({});
    expect(defaults.studyGroups).toBe(true);
    expect(defaults.collaborativeSolving).toBe(true);
    expect(defaults.learningDashboard).toBe(true);
  });

  it("cho phép bật/tắt độc lập từng cờ Phase 2A mà không ảnh hưởng cờ Phase 1", () => {
    const flags = resolveFeatureFlags({
      NEXT_PUBLIC_FF_STUDY_GROUPS: "false",
      NEXT_PUBLIC_FF_COLLABORATIVE_SOLVING: "0",
      NEXT_PUBLIC_FF_LEARNING_DASHBOARD: "off",
    });

    expect(flags.studyGroups).toBe(false);
    expect(flags.collaborativeSolving).toBe(false);
    expect(flags.learningDashboard).toBe(false);

    // Các cờ Phase 1 giữ nguyên mặc định bật
    expect(flags.draftAutoSave).toBe(true);
    expect(flags.unansweredFilter).toBe(true);
    expect(flags.followSystem).toBe(true);
    expect(flags.communitySafety).toBe(true);
    expect(flags.activityFeed).toBe(true);
    expect(flags.onboarding).toBe(true);
  });
});

describe("Sprint 2A — Study Group Slugify & Validation", () => {
  it("chuyển đổi tiếng Việt có dấu, ký tự đ/Đ và ký tự đặc biệt thành slug chuẩn", () => {
    expect(slugifyStudyGroupName("CLB Hình học Phẳng & Olympiad")).toBe(
      "clb-hinh-hoc-phang-olympiad"
    );
    expect(slugifyStudyGroupName("Đội tuyển Đại số — Lớp 10")).toBe(
      "doi-tuyen-dai-so-lop-10"
    );
    expect(slugifyStudyGroupName("   ---Số học 2026!!!---   ")).toBe(
      "so-hoc-2026"
    );

    const longSlug = slugifyStudyGroupName("Nhóm ôn luyện ".repeat(20));
    expect(longSlug.length).toBeLessThanOrEqual(64);
    expect(longSlug.endsWith("-")).toBe(false);
  });

  it("xác thực hợp lệ tên nhóm, mô tả, màu nhấn, chuyên mục và slug", () => {
    const valid = validateStudyGroupInput({
      name: "  Nhóm Bất đẳng thức & Cực trị  ",
      description: "Trao đổi kỹ thuật AM-GM, Cauchy-Schwarz, Holder.",
      coverColor: "emerald",
      categoryId: 1,
      isPublic: true,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data).toEqual({
        name: "Nhóm Bất đẳng thức & Cực trị",
        slug: "nhom-bat-dang-thuc-cuc-tri",
        description: "Trao đổi kỹ thuật AM-GM, Cauchy-Schwarz, Holder.",
        coverColor: "emerald",
        categoryId: 1,
        isPublic: true,
      });
    }

    // Mặc định coverColor='blue', categoryId=null, isPublic=true khi bỏ trống
    const minimal = validateStudyGroupInput({
      name: "Algebra Club",
    });
    expect(minimal.ok).toBe(true);
    if (minimal.ok) {
      expect(minimal.data.coverColor).toBe("blue");
      expect(minimal.data.categoryId).toBeNull();
      expect(minimal.data.isPublic).toBe(true);
      expect(minimal.data.description).toBe("");
    }
  });

  it("từ chối tên quá ngắn/dài, mô tả vượt 500 ký tự, slug rỗng hoặc coverColor sai", () => {
    expect(validateStudyGroupInput({ name: "AB" }).ok).toBe(false);
    expect(validateStudyGroupInput({ name: "A".repeat(81) }).ok).toBe(false);
    expect(
      validateStudyGroupInput({
        name: "Nhóm Hình học",
        description: "x".repeat(501),
      }).ok
    ).toBe(false);
    expect(
      validateStudyGroupInput({
        name: "Nhóm Hình học",
        coverColor: "neon-pink",
      }).ok
    ).toBe(false);
    expect(
      validateStudyGroupInput({
        name: "!!!",
      }).ok
    ).toBe(false);
    expect(
      validateStudyGroupInput({
        name: "Nhóm Số học",
        categoryId: -3,
      }).ok
    ).toBe(false);
  });

  it("chuẩn hóa màu nhấn và kiểm tra vai trò thành viên nhóm", () => {
    expect(STUDY_GROUP_COVER_COLORS).toEqual([
      "blue",
      "indigo",
      "emerald",
      "amber",
      "rose",
    ]);
    expect(isValidStudyGroupCoverColor("indigo")).toBe(true);
    expect(isValidStudyGroupCoverColor("purple")).toBe(false);
    expect(normalizeStudyGroupCoverColor("rose")).toBe("rose");
    expect(normalizeStudyGroupCoverColor("invalid")).toBe("blue");
    expect(normalizeStudyGroupCoverColor(null)).toBe("blue");

    expect(isStudyGroupMemberRole("member")).toBe(true);
    expect(isStudyGroupMemberRole("leader")).toBe(true);
    expect(isStudyGroupMemberRole("admin")).toBe(false);
  });
});

describe("Sprint 2A — Max Joined Groups Cap & Join Eligibility", () => {
  it("áp đặt giới hạn cứng tối đa 10 nhóm học tập cho mỗi học sinh", () => {
    expect(MAX_JOINED_STUDY_GROUPS).toBe(10);

    expect(
      validateJoinStudyGroupEligibility({
        isPublic: true,
        isArchived: false,
        currentJoinedCount: 9,
        alreadyMember: false,
      })
    ).toEqual({ ok: true, nextJoined: true });

    const atCap = validateJoinStudyGroupEligibility({
      isPublic: true,
      isArchived: false,
      currentJoinedCount: MAX_JOINED_STUDY_GROUPS,
      alreadyMember: false,
    });
    expect(atCap.ok).toBe(false);
  });

  it("chặn tham gia nhóm đã lưu trữ hoặc nhóm riêng tư, nhưng vẫn cho phép thành viên rời nhóm", () => {
    expect(
      validateJoinStudyGroupEligibility({
        isPublic: true,
        isArchived: true,
        currentJoinedCount: 0,
        alreadyMember: false,
      }).ok
    ).toBe(false);

    expect(
      validateJoinStudyGroupEligibility({
        isPublic: false,
        isArchived: false,
        currentJoinedCount: 0,
        alreadyMember: false,
      }).ok
    ).toBe(false);

    // Thành viên hiện tại luôn được rời nhóm kể cả khi nhóm bị lưu trữ hoặc ở trần 10 nhóm
    expect(
      validateJoinStudyGroupEligibility({
        isPublic: false,
        isArchived: true,
        currentJoinedCount: MAX_JOINED_STUDY_GROUPS,
        alreadyMember: true,
      })
    ).toEqual({ ok: true, nextJoined: false });
  });
});

describe("Sprint 2A — Navigation & Admin Tab Wiring", () => {
  it("nhận diện đúng tiêu đề trang, trạng thái active và tab quản trị groups", () => {
    expect(getRoutePageTitle("/groups")).toBe("Nhóm học tập");
    expect(getRoutePageTitle("/groups/hinh-hoc-olympiad")).toBe("Nhóm học tập");
    expect(isNavRouteActive("/groups", "/groups")).toBe(true);
    expect(isNavRouteActive("/groups/hinh-hoc-olympiad", "/groups")).toBe(true);
    expect(isNavRouteActive("/groups", "/")).toBe(false);
    expect(normalizeAdminTab("groups")).toBe("groups");
    expect(CACHE_TAGS.studyGroups).toBe("study-groups");
    expect(CACHE_TAGS.studyGroupsList).toBe("study-groups-list");
    expect(getStudyGroupCacheTag("  CLB-Hinh-Hoc  ")).toBe(
      "study-group:clb-hinh-hoc"
    );
  });
});

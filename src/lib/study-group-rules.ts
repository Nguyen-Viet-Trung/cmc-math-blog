import type { StudyGroupMemberRole } from "./types";

export const MAX_JOINED_STUDY_GROUPS = 10;

export const STUDY_GROUP_COVER_COLORS = [
  "blue",
  "indigo",
  "emerald",
  "amber",
  "rose",
] as const;

export type StudyGroupCoverColor = (typeof STUDY_GROUP_COVER_COLORS)[number];

const ALLOWED_COVER_COLOR_SET = new Set<string>(STUDY_GROUP_COVER_COLORS);

export const STUDY_GROUP_COVER_COLOR_OPTIONS: ReadonlyArray<{
  value: StudyGroupCoverColor;
  label: string;
}> = [
  { value: "blue", label: "Xanh dương" },
  { value: "indigo", label: "Chàm" },
  { value: "emerald", label: "Xanh lá" },
  { value: "amber", label: "Vàng hổ phách" },
  { value: "rose", label: "Đỏ hồng" },
];

export function isValidStudyGroupCoverColor(
  raw: unknown
): raw is StudyGroupCoverColor {
  return typeof raw === "string" && ALLOWED_COVER_COLOR_SET.has(raw);
}

export function normalizeStudyGroupCoverColor(
  raw?: string | null
): StudyGroupCoverColor {
  if (raw && isValidStudyGroupCoverColor(raw)) {
    return raw;
  }
  return "blue";
}

export function isStudyGroupMemberRole(
  raw: unknown
): raw is StudyGroupMemberRole {
  return raw === "member" || raw === "leader";
}

export function slugifyStudyGroupName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
}

export interface StudyGroupInputPayload {
  name: string;
  slug?: string;
  description?: string;
  coverColor?: string;
  categoryId?: number | null;
  isPublic?: boolean;
}

export interface ValidatedStudyGroupInput {
  name: string;
  slug: string;
  description: string;
  coverColor: StudyGroupCoverColor;
  categoryId: number | null;
  isPublic: boolean;
}

export function validateStudyGroupInput(
  input: StudyGroupInputPayload
):
  | { ok: true; data: ValidatedStudyGroupInput }
  | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 3 || name.length > 80) {
    return {
      ok: false,
      error: "Tên nhóm học tập cần có từ 3 đến 80 ký tự.",
    };
  }

  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  if (description.length > 500) {
    return {
      ok: false,
      error: "Mô tả nhóm học tập tối đa 500 ký tự.",
    };
  }

  const rawSlug =
    typeof input.slug === "string" && input.slug.trim().length > 0
      ? input.slug.trim()
      : name;
  const slug = slugifyStudyGroupName(rawSlug);
  if (slug.length < 2 || slug.length > 64) {
    return {
      ok: false,
      error:
        "Đường dẫn (slug) nhóm không hợp lệ. Vui lòng nhập tên có ký tự chữ hoặc số.",
    };
  }

  let coverColor: StudyGroupCoverColor = "blue";
  if (input.coverColor !== undefined && input.coverColor !== "") {
    if (!isValidStudyGroupCoverColor(input.coverColor)) {
      return {
        ok: false,
        error:
          "Màu nhấn không hợp lệ. Chỉ chấp nhận: blue, indigo, emerald, amber, rose.",
      };
    }
    coverColor = input.coverColor;
  }

  let categoryId: number | null = null;
  if (input.categoryId !== undefined && input.categoryId !== null) {
    const num = Number(input.categoryId);
    if (!Number.isInteger(num) || num <= 0) {
      return {
        ok: false,
        error: "Chuyên mục gắn với nhóm không hợp lệ.",
      };
    }
    categoryId = num;
  }

  const isPublic = input.isPublic === undefined ? true : Boolean(input.isPublic);

  return {
    ok: true,
    data: {
      name,
      slug,
      description,
      coverColor,
      categoryId,
      isPublic,
    },
  };
}

export function validateJoinStudyGroupEligibility(input: {
  isPublic: boolean;
  isArchived: boolean;
  currentJoinedCount: number;
  alreadyMember: boolean;
}): { ok: true; nextJoined: boolean } | { ok: false; error: string } {
  if (input.alreadyMember) {
    return { ok: true, nextJoined: false };
  }
  if (input.isArchived) {
    return {
      ok: false,
      error: "Nhóm học tập này đã được lưu trữ, không thể tham gia thêm.",
    };
  }
  if (!input.isPublic) {
    return {
      ok: false,
      error: "Nhóm học tập này đang ở chế độ riêng tư.",
    };
  }
  if (input.currentJoinedCount >= MAX_JOINED_STUDY_GROUPS) {
    return {
      ok: false,
      error: `Mỗi học sinh chỉ có thể tham gia tối đa ${MAX_JOINED_STUDY_GROUPS} nhóm học tập cùng lúc.`,
    };
  }
  return { ok: true, nextJoined: true };
}

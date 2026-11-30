import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const rawLine of fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("❌ Thiếu DIRECT_URL / DATABASE_URL trong .env.local");
  process.exit(1);
}

const sql = postgres(dbUrl, { prepare: false, max: 1, connect_timeout: 10 });

const statements = [
  // 1. Bảng Study Groups (Nhóm học tập có cấu trúc)
  `CREATE TABLE IF NOT EXISTS public.study_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category_id INTEGER REFERENCES public.categories(id) ON DELETE SET NULL,
    cover_color TEXT NOT NULL DEFAULT 'blue',
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,

  // 2. Bảng Thành viên Nhóm học tập
  `CREATE TABLE IF NOT EXISTS public.study_group_members (
    group_id UUID NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'leader')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (group_id, user_id)
  )`,

  // 3. Cột group_id tùy chọn trên public.threads (100% additive & nullable)
  `ALTER TABLE public.threads
    ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES public.study_groups(id) ON DELETE SET NULL`,

  // 4. Indexes tối ưu truy vấn Study Groups & bài viết trong nhóm
  `DROP INDEX IF EXISTS public.idx_study_groups_active`,
  `CREATE INDEX IF NOT EXISTS idx_study_groups_active
    ON public.study_groups(is_archived, is_public, updated_at DESC, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_study_groups_category
    ON public.study_groups(category_id)
    WHERE category_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_study_groups_created_by
    ON public.study_groups(created_by)
    WHERE created_by IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_study_group_members_user
    ON public.study_group_members(user_id, joined_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_study_group_members_group_role_joined
    ON public.study_group_members(group_id, role, joined_at ASC)`,
  `DROP INDEX IF EXISTS public.idx_threads_group_pinned_created`,
  `CREATE INDEX IF NOT EXISTS idx_threads_group_pinned_created
    ON public.threads(group_id, is_pinned DESC, created_at DESC)
    INCLUDE (status)
    WHERE group_id IS NOT NULL`,

  // 5. Bật Row Level Security (RLS) bắt buộc trên mọi bảng mới
  `ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY`,
];

try {
  for (const stmt of statements) {
    await sql.unsafe(stmt);
  }
  console.log(
    `✅ Đã áp dụng thành công schema Sprint 2A (${statements.length} câu lệnh SQL additive & idempotent).`
  );
} finally {
  await sql.end();
}

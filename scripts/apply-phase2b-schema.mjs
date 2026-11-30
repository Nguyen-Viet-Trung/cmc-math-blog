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
  // 1. Mở rộng public.replies cho Collaborative Problem Solving (100% additive & backward-compatible)
  `ALTER TABLE public.replies
    ADD COLUMN IF NOT EXISTS approach_label TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS is_best_explanation BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS explanation_votes_count INTEGER NOT NULL DEFAULT 0 CHECK (explanation_votes_count >= 0),
    ADD COLUMN IF NOT EXISTS teacher_note TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS teacher_note_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS teacher_note_at TIMESTAMPTZ`,

  // 2. Bảng bầu chọn "Lời giải dễ hiểu" (tách biệt hoàn toàn khỏi points_balance & reply_upvotes)
  `CREATE TABLE IF NOT EXISTS public.reply_explanation_votes (
    reply_id UUID NOT NULL REFERENCES public.replies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (reply_id, user_id)
  )`,

  // 3. Indexes tối ưu truy vấn Best Explanation (UNIQUE partial <=1/thread) & Explanation Votes (covering composite)
  `DROP INDEX IF EXISTS public.idx_replies_best_explanation`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_replies_best_explanation
    ON public.replies(thread_id)
    WHERE is_best_explanation = TRUE`,
  `CREATE INDEX IF NOT EXISTS idx_replies_teacher_note_by
    ON public.replies(teacher_note_by)
    WHERE teacher_note_by IS NOT NULL`,
  `DROP INDEX IF EXISTS public.idx_reply_exp_votes_user`,
  `CREATE INDEX IF NOT EXISTS idx_reply_exp_votes_user
    ON public.reply_explanation_votes(user_id, reply_id)`,

  // 4. Bật Row Level Security (RLS) bắt buộc trên bảng mới
  `ALTER TABLE public.reply_explanation_votes ENABLE ROW LEVEL SECURITY`,
];

try {
  for (const stmt of statements) {
    await sql.unsafe(stmt);
  }
  console.log(
    `✅ Đã áp dụng thành công schema Sprint 2B (${statements.length} câu lệnh SQL additive & idempotent).`
  );
} finally {
  await sql.end();
}
